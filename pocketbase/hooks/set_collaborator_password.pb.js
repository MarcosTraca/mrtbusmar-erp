/// <reference path="../pb_data/types.d.ts" />

/**
 * 1. Endpoint para definição / redefinição de senha de colaboradores pelo ERP MRT Busmar.
 * Rota: POST /backend/v1/mrt/set-collaborator-password
 */
routerAdd('POST', '/backend/v1/mrt/set-collaborator-password', (e) => {
  // Helper local inline para converter qualquer valor para string segura no Goja
  const toSafeStr = (v) => {
    if (v === undefined || v === null) return ''
    const s = String(v)
    if (s.indexOf('function') !== -1 && s.indexOf('[native code]') !== -1) {
      return ''
    }
    return s
  }

  // Helper local inline para extrair e-mail com segurança do authRecord do PocketBase
  const extractAuthEmail = (authRec) => {
    if (!authRec) return ''
    try {
      if (typeof authRec.getString === 'function') {
        const val = authRec.getString('email')
        if (val) return toSafeStr(val).trim().toLowerCase()
      }
    } catch (_) {}
    try {
      const p = authRec.email
      if (p && typeof p !== 'function') {
        const s = toSafeStr(p).trim().toLowerCase()
        if (s && s.indexOf('@') !== -1) return s
      }
    } catch (_) {}
    return ''
  }

  // Helper local inline para extrair corpo da requisição de forma segura
  const extractBody = () => {
    let b = {}
    try {
      if (e.requestInfo && typeof e.requestInfo === 'function') {
        const info = e.requestInfo()
        if (info && info.body) {
          b = info.body
        }
      }
    } catch (_) {}

    if (!b || Object.keys(b).length === 0) {
      try {
        const raw = toString(e.request.body)
        if (raw) {
          b = JSON.parse(raw)
        }
      } catch (_) {}
    }
    return b || {}
  }

  // Helper local inline para verificar permissão do usuário solicitante
  const isUserPermitted = (authRec) => {
    if (!authRec) return false
    const emailStr = extractAuthEmail(authRec)

    let roleStr = ''
    try {
      if (typeof authRec.getString === 'function') {
        roleStr = toSafeStr(authRec.getString('role')).toLowerCase()
      }
    } catch (_) {}

    if (
      emailStr === 'marcostraca@icloud.com' ||
      emailStr === 'marcos@mrtbusmar.com.br' ||
      (emailStr && emailStr.indexOf('admin') !== -1) ||
      roleStr === 'admin'
    ) {
      return true
    }

    try {
      let sellerRec = null
      try {
        sellerRec = $app.findFirstRecordByFilter(
          'sellers',
          `email = '${emailStr}' || user_account = '${authRec.id}'`,
        )
      } catch (_) {
        sellerRec = null
      }

      if (sellerRec) {
        // Flag de delegação explícita dada pelo administrador
        if (sellerRec.getBool('can_reset_password') === true) {
          return true
        }

        const role = toSafeStr(sellerRec.getString('role')).toLowerCase()
        const deptId = toSafeStr(sellerRec.getString('department')).trim()
        let deptName = ''
        if (deptId) {
          try {
            const d = $app.findRecordById('departments', deptId)
            if (d) deptName = toSafeStr(d.getString('name')).toLowerCase()
          } catch (_) {}
        }

        const isAdminRole =
          role.indexOf('admin') !== -1 ||
          deptName.indexOf('admin') !== -1 ||
          role.indexOf('diretor') !== -1 ||
          deptName.indexOf('diretoria') !== -1

        const isFinanceiroRole =
          role.indexOf('financ') !== -1 ||
          deptName.indexOf('financ') !== -1 ||
          role.indexOf('fatur') !== -1 ||
          deptName.indexOf('fatur') !== -1

        if (isAdminRole || isFinanceiroRole) {
          return true
        }
      }
    } catch (err) {
      console.log('[SET_COLLABORATOR_PASSWORD] ERRO AO CHECAR PERMISSÕES:', err)
    }

    return false
  }

  // 1. Identificar usuário autenticado
  let authRecord = e.auth
  if (!authRecord) {
    try {
      const authHeader = toSafeStr(e.request.header.get('Authorization'))
      const parts = authHeader.split(' ')
      const token = parts.length === 2 ? parts[1] : parts[0]
      if (token) {
        authRecord = $app.findAuthRecordByToken(token, 'auth')
      }
    } catch (_) {}
  }

  if (!authRecord) {
    console.log('[SET_COLLABORATOR_PASSWORD] ERRO: NÃO AUTENTICADO')
    return e.json(401, {
      success: false,
      message: 'NÃO AUTORIZADO: USUÁRIO NÃO AUTENTICADO NO SISTEMA.',
    })
  }

  const isAuthorized = isUserPermitted(authRecord)
  const callerEmail = extractAuthEmail(authRecord)

  if (!isAuthorized) {
    console.log(
      '[SET_COLLABORATOR_PASSWORD] BLOQUEIO: USUÁRIO',
      callerEmail || authRecord.id,
      'SEM PERMISSÃO',
    )
    return e.json(403, {
      success: false,
      message:
        'BLOQUEIO: APENAS ADMINISTRADOR, FINANCEIRO OU COLABORADOR COM PERMISSÃO DELEGADA PODE DEFINIR SENHA.',
    })
  }

  // 2. Leitura e validação do corpo da requisição (SEMPRE convertendo para string antes de .trim)
  const body = extractBody()

  const sellerId = toSafeStr(body.sellerId).trim()
  const email = toSafeStr(body.email).trim().toLowerCase()
  const name = toSafeStr(body.name).trim()
  const newPassword = toSafeStr(body.newPassword)
  const unidade = toSafeStr(body.unidade).trim().toUpperCase() === 'FILIAL' ? 'FILIAL' : 'MATRIZ'

  if (!email) {
    console.log('[SET_COLLABORATOR_PASSWORD] ERRO: E-MAIL NÃO INFORMADO')
    return e.json(400, {
      success: false,
      message: 'E-MAIL DO COLABORADOR É OBRIGATÓRIO PARA CADASTRAR O LOGIN.',
    })
  }

  // Validação da senha: mínimo 6 caracteres, aceitando maiúsculas, minúsculas, números e especiais
  if (!newPassword || newPassword.length < 6) {
    console.log('[SET_COLLABORATOR_PASSWORD] ERRO: SENHA MUITO CURTA PARA O EMAIL:', email)
    return e.json(400, {
      success: false,
      message:
        'A SENHA DEVE CONTER NO MÍNIMO 6 DÍGITOS, PODENDO COMBINAR MAIÚSCULAS, MINÚSCULAS, NÚMEROS E CARACTERES ESPECIAIS.',
    })
  }

  // 3. Criação ou atualização do usuário em users com privilégio total ($app)
  let userRecord = null
  let isExisting = false

  try {
    userRecord = $app.findFirstRecordByFilter('users', `email = '${email}'`)
    isExisting = true
  } catch (_) {
    userRecord = null
    isExisting = false
  }

  try {
    if (isExisting && userRecord) {
      userRecord.set('password', newPassword)
      userRecord.set('passwordConfirm', newPassword)
      if (name) {
        userRecord.set('name', name)
      }
      if (unidade) {
        userRecord.set('unidade', unidade)
      }
      $app.save(userRecord)
      console.log(
        '[SET_COLLABORATOR_PASSWORD] SENHA ATUALIZADA COM SUCESSO PARA O USUÁRIO EXISTENTE:',
        email,
        'ID:',
        userRecord.id,
      )
    } else {
      const usersCol = $app.findCollectionByNameOrId('users')
      userRecord = new Record(usersCol)
      userRecord.set('email', email)
      userRecord.set('password', newPassword)
      userRecord.set('passwordConfirm', newPassword)
      userRecord.set('name', name || email.split('@')[0])
      userRecord.set('emailVisibility', false)
      userRecord.set('verified', true)
      userRecord.set('unidade', unidade)
      $app.save(userRecord)
      console.log(
        '[SET_COLLABORATOR_PASSWORD] NOVO USUÁRIO CRIADO COM SUCESSO:',
        email,
        'ID:',
        userRecord.id,
      )
    }
  } catch (saveErr) {
    const rawMsg = toSafeStr(saveErr && saveErr.message ? saveErr.message : saveErr).toUpperCase()
    console.log(
      '[SET_COLLABORATOR_PASSWORD] ERRO AO SALVAR RECORD NA COLEÇÃO USERS:',
      email,
      rawMsg,
    )
    return e.json(400, {
      success: false,
      message: `FALHA AO DEFINIR SENHA DO USUÁRIO: ${rawMsg}`,
    })
  }

  const userId = userRecord.id
  const nowIso = new Date().toISOString()

  // 4. Atualizar ou criar vínculo em seller_accounts
  try {
    let existingAcc = null
    try {
      if (sellerId) {
        existingAcc = $app.findFirstRecordByFilter(
          'seller_accounts',
          `seller = '${sellerId}' || user = '${userId}' || email = '${email}'`,
        )
      } else {
        existingAcc = $app.findFirstRecordByFilter(
          'seller_accounts',
          `user = '${userId}' || email = '${email}'`,
        )
      }
    } catch (_) {
      existingAcc = null
    }

    if (existingAcc) {
      if (sellerId) existingAcc.set('seller', sellerId)
      existingAcc.set('user', userId)
      existingAcc.set('email', email)
      existingAcc.set('last_password_reset', nowIso)
      existingAcc.set('reset_by_admin', true)
      $app.save(existingAcc)
      console.log(
        '[SET_COLLABORATOR_PASSWORD] SELLER_ACCOUNTS ATUALIZADO COM SUCESSO:',
        existingAcc.id,
      )
    } else if (sellerId) {
      const saCol = $app.findCollectionByNameOrId('seller_accounts')
      const newAcc = new Record(saCol)
      newAcc.set('seller', sellerId)
      newAcc.set('user', userId)
      newAcc.set('email', email)
      newAcc.set('last_password_reset', nowIso)
      newAcc.set('reset_by_admin', true)
      $app.save(newAcc)
      console.log('[SET_COLLABORATOR_PASSWORD] SELLER_ACCOUNTS CRIADO COM SUCESSO:', newAcc.id)
    }
  } catch (accErr) {
    console.log(
      '[SET_COLLABORATOR_PASSWORD] AVISO AO SINCRONIZAR SELLER_ACCOUNTS (NÃO CRÍTICO):',
      accErr,
    )
  }

  // 5. Atualizar colaborador em sellers (user_account e has_login = true)
  if (sellerId) {
    try {
      const sellerRecord = $app.findRecordById('sellers', sellerId)
      if (sellerRecord) {
        sellerRecord.set('user_account', userId)
        sellerRecord.set('has_login', true)
        $app.save(sellerRecord)
        console.log('[SET_COLLABORATOR_PASSWORD] SELLER ATUALIZADO COM HAS_LOGIN=TRUE:', sellerId)
      }
    } catch (selErr) {
      console.log('[SET_COLLABORATOR_PASSWORD] AVISO AO ATUALIZAR SELLER (NÃO CRÍTICO):', selErr)
    }
  }

  console.log('[SET_COLLABORATOR_PASSWORD] OPERAÇÃO CONCLUÍDA COM SUCESSO PARA:', email)
  return e.json(200, {
    success: true,
    userId: userId,
    message: 'SENHA DEFINIDA COM SUCESSO!',
  })
})

/**
 * 2. Endpoint para gerar link direto de redefinição de senha para envio por WhatsApp / E-mail.
 * Rota: POST /backend/v1/mrt/generate-reset-link
 *
 * Parâmetros esperados no body (JSON):
 *   { email, sellerId }
 *
 * Retorna:
 *   { success: true, resetToken, resetUrl, email, message }
 */
routerAdd('POST', '/backend/v1/mrt/generate-reset-link', (e) => {
  // Helper local inline para converter qualquer valor para string segura no Goja
  const toSafeStr = (v) => {
    if (v === undefined || v === null) return ''
    const s = String(v)
    if (s.indexOf('function') !== -1 && s.indexOf('[native code]') !== -1) {
      return ''
    }
    return s
  }

  // Helper local inline para extrair e-mail com segurança do authRecord do PocketBase
  const extractAuthEmail = (authRec) => {
    if (!authRec) return ''
    try {
      if (typeof authRec.getString === 'function') {
        const val = authRec.getString('email')
        if (val) return toSafeStr(val).trim().toLowerCase()
      }
    } catch (_) {}
    try {
      const p = authRec.email
      if (p && typeof p !== 'function') {
        const s = toSafeStr(p).trim().toLowerCase()
        if (s && s.indexOf('@') !== -1) return s
      }
    } catch (_) {}
    return ''
  }

  // Helper local inline para extrair corpo da requisição de forma segura
  const extractBody = () => {
    let b = {}
    try {
      if (e.requestInfo && typeof e.requestInfo === 'function') {
        const info = e.requestInfo()
        if (info && info.body) {
          b = info.body
        }
      }
    } catch (_) {}

    if (!b || Object.keys(b).length === 0) {
      try {
        const raw = toString(e.request.body)
        if (raw) {
          b = JSON.parse(raw)
        }
      } catch (_) {}
    }
    return b || {}
  }

  // Helper local inline para verificar permissão do usuário solicitante
  const isUserPermitted = (authRec) => {
    if (!authRec) return false
    const emailStr = extractAuthEmail(authRec)

    let roleStr = ''
    try {
      if (typeof authRec.getString === 'function') {
        roleStr = toSafeStr(authRec.getString('role')).toLowerCase()
      }
    } catch (_) {}

    if (
      emailStr === 'marcostraca@icloud.com' ||
      emailStr === 'marcos@mrtbusmar.com.br' ||
      (emailStr && emailStr.indexOf('admin') !== -1) ||
      roleStr === 'admin'
    ) {
      return true
    }

    try {
      let sellerRec = null
      try {
        sellerRec = $app.findFirstRecordByFilter(
          'sellers',
          `email = '${emailStr}' || user_account = '${authRec.id}'`,
        )
      } catch (_) {
        sellerRec = null
      }

      if (sellerRec) {
        // Flag de delegação explícita dada pelo administrador
        if (sellerRec.getBool('can_reset_password') === true) {
          return true
        }

        const role = toSafeStr(sellerRec.getString('role')).toLowerCase()
        const deptId = toSafeStr(sellerRec.getString('department')).trim()
        let deptName = ''
        if (deptId) {
          try {
            const d = $app.findRecordById('departments', deptId)
            if (d) deptName = toSafeStr(d.getString('name')).toLowerCase()
          } catch (_) {}
        }

        const isAdminRole =
          role.indexOf('admin') !== -1 ||
          deptName.indexOf('admin') !== -1 ||
          role.indexOf('diretor') !== -1 ||
          deptName.indexOf('diretoria') !== -1

        const isFinanceiroRole =
          role.indexOf('financ') !== -1 ||
          deptName.indexOf('financ') !== -1 ||
          role.indexOf('fatur') !== -1 ||
          deptName.indexOf('fatur') !== -1

        if (isAdminRole || isFinanceiroRole) {
          return true
        }
      }
    } catch (err) {
      console.log('[GENERATE_RESET_LINK] ERRO AO CHECAR PERMISSÕES:', err)
    }

    return false
  }

  // 1. Identificar usuário autenticado
  let authRecord = e.auth
  if (!authRecord) {
    try {
      const authHeader = toSafeStr(e.request.header.get('Authorization'))
      const parts = authHeader.split(' ')
      const token = parts.length === 2 ? parts[1] : parts[0]
      if (token) {
        authRecord = $app.findAuthRecordByToken(token, 'auth')
      }
    } catch (_) {}
  }

  if (!authRecord) {
    console.log('[GENERATE_RESET_LINK] ERRO: NÃO AUTENTICADO')
    return e.json(401, {
      success: false,
      message: 'NÃO AUTORIZADO: USUÁRIO NÃO AUTENTICADO NO SISTEMA.',
    })
  }

  const isAuthorized = isUserPermitted(authRecord)
  const callerEmail = extractAuthEmail(authRecord)

  if (!isAuthorized) {
    console.log(
      '[GENERATE_RESET_LINK] BLOQUEIO: USUÁRIO',
      callerEmail || authRecord.id,
      'SEM PERMISSÃO',
    )
    return e.json(403, {
      success: false,
      message:
        'BLOQUEIO: APENAS ADMINISTRADOR, FINANCEIRO OU COLABORADOR COM PERMISSÃO DELEGADA PODE GERAR LINK DE REDEFINIÇÃO.',
    })
  }

  const body = extractBody()
  const email = toSafeStr(body.email).trim().toLowerCase()
  const sellerId = toSafeStr(body.sellerId).trim()

  if (!email) {
    return e.json(400, {
      success: false,
      message: 'E-MAIL DO COLABORADOR É OBRIGATÓRIO PARA GERAR O LINK.',
    })
  }

  let userRecord = null
  try {
    userRecord = $app.findFirstRecordByFilter('users', `email = '${email}'`)
  } catch (_) {
    userRecord = null
  }

  // Se o usuário não existir na coleção users, cria temporariamente para possibilitar a redefinição
  if (!userRecord) {
    try {
      let sellerName = email.split('@')[0]
      if (sellerId) {
        try {
          const s = $app.findRecordById('sellers', sellerId)
          if (s) sellerName = toSafeStr(s.getString('name')) || sellerName
        } catch (_) {}
      }
      const usersCol = $app.findCollectionByNameOrId('users')
      userRecord = new Record(usersCol)
      const tempPass = $security.randomString(16)
      userRecord.set('email', email)
      userRecord.set('password', tempPass)
      userRecord.set('passwordConfirm', tempPass)
      userRecord.set('name', sellerName)
      userRecord.set('emailVisibility', false)
      userRecord.set('verified', true)
      userRecord.set('unidade', 'MATRIZ')
      $app.save(userRecord)

      if (sellerId) {
        try {
          const sellerRecord = $app.findRecordById('sellers', sellerId)
          if (sellerRecord) {
            sellerRecord.set('user_account', userRecord.id)
            sellerRecord.set('has_login', true)
            $app.save(sellerRecord)
          }
        } catch (_) {}
      }
    } catch (createErr) {
      const errMsg = toSafeStr(
        createErr && createErr.message ? createErr.message : createErr,
      ).toUpperCase()
      return e.json(400, {
        success: false,
        message: `FALHA AO PREPARAR CONTA DO USUÁRIO: ${errMsg}`,
      })
    }
  }

  let resetToken = ''
  try {
    if (typeof userRecord.newPasswordResetToken === 'function') {
      resetToken = userRecord.newPasswordResetToken()
    } else {
      const tokenKey = userRecord.tokenKey() || userRecord.getString('tokenKey')
      resetToken = $security.createJWT(
        { id: userRecord.id, type: 'auth:password-reset' },
        tokenKey,
        1800,
      )
    }
  } catch (tokErr) {
    console.log('[GENERATE_RESET_LINK] ERRO AO GERAR TOKEN:', tokErr)
    return e.json(500, {
      success: false,
      message: 'FALHA AO GERAR TOKEN DE REDEFINIÇÃO NO SERVIDOR.',
    })
  }

  const resetPath = `/reset-password?token=${encodeURIComponent(resetToken)}`

  return e.json(200, {
    success: true,
    resetToken: resetToken,
    resetUrl: resetPath,
    email: email,
    message: 'LINK DE REDEFINIÇÃO GERADO COM SUCESSO!',
  })
})

/**
 * 3. Endpoint para registrar falha de autenticação do administrador no servidor
 * e disparar automaticamente o e-mail nativo de redefinição de senha após 5 erros consecutivos.
 * Rota: POST /backend/v1/mrt/admin-failed-attempt
 *
 * Parâmetros esperados no body (JSON):
 *   { email }
 *
 * Gotcha Goja: Converter todos os campos com String() antes de .trim().
 * Persistido na coleção login_failed_attempts para suportar o pool de VMs sem variáveis no top-level.
 */
routerAdd('POST', '/backend/v1/mrt/admin-failed-attempt', (e) => {
  const toSafeStr = (v) => {
    if (v === undefined || v === null) return ''
    const s = String(v)
    if (s.indexOf('function') !== -1 && s.indexOf('[native code]') !== -1) {
      return ''
    }
    return s
  }

  const extractBody = () => {
    let b = {}
    try {
      if (e.requestInfo && typeof e.requestInfo === 'function') {
        const info = e.requestInfo()
        if (info && info.body) {
          b = info.body
        }
      }
    } catch (_) {}

    if (!b || Object.keys(b).length === 0) {
      try {
        const raw = toString(e.request.body)
        if (raw) {
          b = JSON.parse(raw)
        }
      } catch (_) {}
    }
    return b || {}
  }

  const body = extractBody()
  const email = toSafeStr(body.email).trim().toLowerCase()

  if (!email) {
    return e.json(400, {
      success: false,
      message: 'E-MAIL É OBRIGATÓRIO.',
    })
  }

  // Verifica se o e-mail pertence a um administrador
  let isAdmin = false
  if (
    email === 'marcostraca@icloud.com' ||
    email === 'marcos@mrtbusmar.com.br' ||
    email.indexOf('admin') !== -1
  ) {
    isAdmin = true
  }

  if (!isAdmin) {
    try {
      const uRec = $app.findFirstRecordByFilter('users', `email = '${email}'`)
      if (uRec) {
        const role = toSafeStr(uRec.getString('role')).toLowerCase()
        if (role === 'admin' || role === 'administrador') {
          isAdmin = true
        }
      }
    } catch (_) {}
  }

  if (!isAdmin) {
    try {
      const sRec = $app.findFirstRecordByFilter('sellers', `email = '${email}'`)
      if (sRec) {
        const role = toSafeStr(sRec.getString('role')).toLowerCase()
        const deptId = toSafeStr(sRec.getString('department')).trim()
        let deptName = ''
        if (deptId) {
          try {
            const d = $app.findRecordById('departments', deptId)
            if (d) deptName = toSafeStr(d.getString('name')).toLowerCase()
          } catch (_) {}
        }
        if (
          role.indexOf('admin') !== -1 ||
          deptName.indexOf('admin') !== -1 ||
          role.indexOf('diretor') !== -1 ||
          deptName.indexOf('diretoria') !== -1
        ) {
          isAdmin = true
        }
      }
    } catch (_) {}
  }

  if (!isAdmin) {
    // Não é admin, não rastreia no servidor para reset automático de admin
    return e.json(200, {
      success: true,
      isAdmin: false,
      attempts: 0,
      resetEmailSent: false,
      message: 'USUÁRIO NÃO É ADMINISTRADOR.',
    })
  }

  // Busca ou cria o registro de tentativas na coleção login_failed_attempts
  let attemptRec = null
  try {
    attemptRec = $app.findFirstRecordByFilter('login_failed_attempts', `email = '${email}'`)
  } catch (_) {
    attemptRec = null
  }

  const nowMs = Date.now()
  let currentCount = 0

  if (attemptRec) {
    const lastAttemptIso = toSafeStr(attemptRec.getString('last_attempt_at'))
    const lastAttemptMs = lastAttemptIso ? new Date(lastAttemptIso).getTime() : 0
    // Janela de retenção: 30 minutos (reset se última tentativa foi há mais de 30 min)
    if (nowMs - lastAttemptMs > 30 * 60 * 1000) {
      currentCount = 0
    } else {
      currentCount = Number(attemptRec.getInt('attempts')) || 0
    }
  } else {
    try {
      const col = $app.findCollectionByNameOrId('login_failed_attempts')
      attemptRec = new Record(col)
      attemptRec.set('email', email)
    } catch (colErr) {
      console.log('[ADMIN_FAILED_ATTEMPT] ERRO AO CRIAR RECORD DE TENTATIVAS:', colErr)
    }
  }

  currentCount += 1
  let resetEmailSent = false
  let resetError = null

  // Se atingir 5 erros consecutivos (ou múltiplos de 5)
  if (currentCount >= 5 && currentCount % 5 === 0) {
    try {
      let userRecord = null
      try {
        userRecord = $app.findFirstRecordByFilter('users', `email = '${email}'`)
      } catch (_) {
        userRecord = null
      }

      if (userRecord) {
        try {
          const usersCol = $app.findCollectionByNameOrId('users')
          // Envia o e-mail nativo de redefinição de senha do PocketBase
          $app.sendAuthResetPassword(usersCol, userRecord)
          resetEmailSent = true
          console.log(
            '[ADMIN_FAILED_ATTEMPT] E-MAIL DE REDEFINIÇÃO ENVIADO NATIVAMENTE PARA O ADMIN:',
            email,
          )
        } catch (sendErr) {
          console.log('[ADMIN_FAILED_ATTEMPT] AVISO AO ENVIAR EMAIL DE REDEFINIÇÃO:', sendErr)
          resetError = toSafeStr(sendErr)
        }
      }
    } catch (err) {
      console.log('[ADMIN_FAILED_ATTEMPT] ERRO AO PROCESSAR RESET DO ADMIN:', err)
      resetError = toSafeStr(err)
    }
  }

  if (attemptRec) {
    try {
      attemptRec.set('attempts', currentCount)
      attemptRec.set('last_attempt_at', new Date(nowMs).toISOString())
      if (resetEmailSent) {
        attemptRec.set('reset_email_sent', true)
      }
      $app.save(attemptRec)
    } catch (saveErr) {
      console.log('[ADMIN_FAILED_ATTEMPT] AVISO AO SALVAR TENTATIVAS:', saveErr)
    }
  }

  return e.json(200, {
    success: true,
    isAdmin: true,
    attempts: currentCount,
    resetEmailSent: resetEmailSent,
    resetError: resetError,
    message: resetEmailSent
      ? 'LIMITE DE 5 ERROS CONSECUTIVOS ATINGIDO. E-MAIL DE REDEFINIÇÃO DE SENHA ENVIADO AUTOMATICAMENTE PARA O ADMINISTRADOR.'
      : `TENTATIVA INCORRETA REGISTRADA NO SERVIDOR (${currentCount}/5).`,
  })
})

/**
 * 4. Endpoint para zerar tentativas do administrador ao realizar login com sucesso
 * Rota: POST /backend/v1/mrt/admin-reset-attempts
 */
routerAdd('POST', '/backend/v1/mrt/admin-reset-attempts', (e) => {
  const toSafeStr = (v) => {
    if (v === undefined || v === null) return ''
    const s = String(v)
    if (s.indexOf('function') !== -1 && s.indexOf('[native code]') !== -1) {
      return ''
    }
    return s
  }

  const extractBody = () => {
    let b = {}
    try {
      if (e.requestInfo && typeof e.requestInfo === 'function') {
        const info = e.requestInfo()
        if (info && info.body) {
          b = info.body
        }
      }
    } catch (_) {}

    if (!b || Object.keys(b).length === 0) {
      try {
        const raw = toString(e.request.body)
        if (raw) {
          b = JSON.parse(raw)
        }
      } catch (_) {}
    }
    return b || {}
  }

  const body = extractBody()
  const email = toSafeStr(body.email).trim().toLowerCase()

  if (email) {
    try {
      const rec = $app.findFirstRecordByFilter('login_failed_attempts', `email = '${email}'`)
      if (rec) {
        $app.delete(rec)
      }
    } catch (_) {}
  }

  return e.json(200, {
    success: true,
    message: 'TENTATIVAS ZERADAS COM SUCESSO.',
  })
})
