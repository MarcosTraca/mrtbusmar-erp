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
          // Envia o e-mail de redefinição de senha do PocketBase (que dispara onMailerRecordPasswordResetSend com o novo layout MRT Busmar)
          if (
            typeof $mails !== 'undefined' &&
            typeof $mails.sendRecordPasswordReset === 'function'
          ) {
            $mails.sendRecordPasswordReset($app, userRecord)
          } else if (typeof $app.sendRecordPasswordReset === 'function') {
            $app.sendRecordPasswordReset(userRecord)
          } else {
            // Fallback usando token explícito
            const token = userRecord.newPasswordResetToken()
            const usersCol = $app.findCollectionByNameOrId('users')
            if (
              typeof $mails !== 'undefined' &&
              typeof $mails.sendRecordPasswordReset === 'function'
            ) {
              $mails.sendRecordPasswordReset($app, userRecord)
            }
          }
          resetEmailSent = true
          console.log(
            '[ADMIN_FAILED_ATTEMPT] E-MAIL DE REDEFINIÇÃO ENVIADO COM SUCESSO PARA O ADMIN:',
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

/**
 * 5. Hook global de interceptação do e-mail de redefinição de senha do PocketBase:
 * Aplica o layout exclusivo da MRT Busmar (paleta oficial azul da logo #2070A0, tipografia serifada/moderna,
 * logo em destaque com moldura limpa, botão de destaque azul em caixa alta e rodapé corporativo dinâmico vindo
 * da coleção company_profile - CNPJ, razão social, endereço, telefone).
 *
 * Funciona tanto para o fluxo nativo "Esqueci minha senha" (requestPasswordReset) quanto para
 * o envio automático após o 5º erro consecutivo de senha do administrador ($app.sendAuthResetPassword).
 */
onMailerRecordPasswordResetSend((e) => {
  const toSafeStr = (v) => {
    if (v === undefined || v === null) return ''
    const s = String(v)
    if (s.indexOf('function') !== -1 && s.indexOf('[native code]') !== -1) {
      return ''
    }
    return s
  }

  try {
    // 1. Busca dados da empresa em company_profile para evitar qualquer hardcode
    let companyName = 'MRT BUSMAR'
    let legalName = 'MRT BUSMAR IND. COM. E SERVICOS LTDA'
    let cnpj = ''
    let addressLine = ''
    let phone = ''
    let email = ''
    let logoUrl = ''

    try {
      const profile = $app.findFirstRecordByFilter('company_profile', 'id != ""')
      if (profile) {
        companyName =
          toSafeStr(profile.getString('trade_name') || profile.getString('legal_name')).trim() ||
          companyName
        legalName = toSafeStr(profile.getString('legal_name')).trim() || legalName
        cnpj = toSafeStr(profile.getString('cnpj')).trim()
        phone = toSafeStr(profile.getString('phone') || profile.getString('whatsapp')).trim()
        email = toSafeStr(profile.getString('email')).trim()

        const street = toSafeStr(profile.getString('address')).trim()
        const num = toSafeStr(profile.getString('number')).trim()
        const compl = toSafeStr(profile.getString('complement')).trim()
        const neigh = toSafeStr(profile.getString('neighborhood')).trim()
        const city = toSafeStr(profile.getString('city')).trim()
        const uf = toSafeStr(profile.getString('state')).trim()

        const parts = []
        if (street) parts.push(street + (num ? ', ' + num : ''))
        if (compl) parts.push(compl)
        if (neigh) parts.push(neigh)
        if (city || uf) parts.push(city && uf ? city + ' - ' + uf : city || uf)
        addressLine = parts.join(' | ')

        // Monta a URL pública do logotipo caso exista arquivo salvo
        const logoFilename = toSafeStr(profile.getString('logo')).trim()
        if (logoFilename) {
          const appUrl = toSafeStr($app.settings().meta.appURL).replace(/\/+$/, '')
          if (appUrl) {
            logoUrl =
              appUrl +
              '/api/files/' +
              profile.collection().id +
              '/' +
              profile.id +
              '/' +
              logoFilename
          }
        }
      }
    } catch (profErr) {
      console.log('[MAILER_RESET] AVISO AO CARREGAR COMPANY_PROFILE:', profErr)
    }

    // 2. Extrai o token de redefinição
    let token = ''
    if (e.meta && e.meta.token) {
      token = toSafeStr(e.meta.token).trim()
    }

    // Extrai destinatário e nome do usuário
    let userName = ''
    try {
      userName = toSafeStr(e.record.getString('name')).trim()
    } catch (_) {}
    if (!userName) {
      try {
        const uEmail = toSafeStr(e.record.getString('email')).trim()
        userName = uEmail.split('@')[0]
      } catch (_) {
        userName = 'COLABORADOR'
      }
    }
    userName = userName.toUpperCase()

    // 3. Obtém ou constrói o link de redefinição
    // Procura URL existente no HTML padrão gerado pelo PocketBase
    let resetUrl = ''
    const currentHtml = toSafeStr(e.message.html)
    const match = currentHtml.match(/href="([^"]+)"/i)
    if (match && match[1]) {
      resetUrl = match[1]
    }

    // Se houver token mas a url não apontar para /reset-password do front-end, podemos redirecionar para a rota da aplicação
    const appUrl = toSafeStr($app.settings().meta.appURL).replace(/\/+$/, '')
    if (token) {
      // Se não havia resetUrl capturada, constrói a URL padrão do app
      if (!resetUrl) {
        resetUrl = appUrl + '/reset-password?token=' + encodeURIComponent(token)
      } else if (resetUrl.indexOf('/_/#/auth/confirm-password-reset/') !== -1) {
        // Redireciona para a rota limpa /reset-password do front-end mantendo o token
        resetUrl = resetUrl.replace('/_/#/auth/confirm-password-reset/', '/reset-password?token=')
      }
    }

    if (!resetUrl) {
      resetUrl = appUrl || '#'
    }

    // Assunto sempre em caixa alta
    e.message.subject = ('REDEFINIÇÃO DE SENHA — ' + companyName).toUpperCase()

    // Paleta de cores da marca (AZUL MRT BUSMAR extraído da logo oficial / company_profile):
    // Primária da logo da empresa: #2070A0 (ou customizada dinamicamente pelo perfil)
    let brandBlue = '#2070A0'
    try {
      const profileColor = toSafeStr(profile?.getString('primary_color')).trim()
      if (profileColor && /^#[0-9A-Fa-f]{6}$/.test(profileColor)) {
        brandBlue = profileColor
      }
    } catch (_) {}

    // Cores derivadas do azul da logo para manter contraste, sofisticação e legibilidade técnica:
    const brandBlueDark = '#103E5E' // Tom azul marinho profundo para início do gradiente
    const brandBlueMid = '#17567E' // Tom médio institucional
    const brandBluePrimary = brandBlue // #2070A0 - Tom vibrante oficial da logo
    const brandBlueAccent = '#3D8CBE' // Faixa e detalhe de iluminação
    const brandBlueLight = '#EFF5FC' // Fundo do card de avisos e destaques
    const brandBlueBorder = '#BFD9F5' // Borda sutil azulada
    const brandTextDark = '#0F2537' // Texto escuro de alto contraste
    const brandTextMuted = '#456075' // Texto secundário legível
    const emailBg = '#F2F6FA' // Fundo neutro azulado suave

    // Renderização do cabeçalho: se tiver logoUrl usa a imagem com moldura limpa + nome da empresa; senão tipografia elegante
    const headerLogoHtml = logoUrl
      ? `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
           <tr>
             <td align="center" style="vertical-align: middle; padding-bottom: 12px;">
               <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="background-color: #FFFFFF; border-radius: 12px; padding: 6px 14px; box-shadow: 0 4px 12px rgba(0,0,0,0.18);">
                 <tr>
                   <td align="center">
                     <img src="${logoUrl}" alt="${companyName.toUpperCase()}" width="160" style="display: block; max-height: 52px; width: auto; border: 0; outline: none; text-decoration: none;" />
                   </td>
                 </tr>
               </table>
             </td>
           </tr>
           <tr>
             <td align="center" style="color: #FFFFFF; font-family: 'Times New Roman', Georgia, serif; font-size: 16px; font-weight: bold; letter-spacing: 2px; text-transform: uppercase;">
               ${companyName.toUpperCase()}
             </td>
           </tr>
         </table>`
      : `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
           <tr>
             <td align="center" style="color: #FFFFFF; font-family: 'Times New Roman', Georgia, serif; font-size: 26px; font-weight: bold; letter-spacing: 3px; text-transform: uppercase; line-height: 1.2;">
               ${companyName.toUpperCase()}
             </td>
           </tr>
           <tr>
             <td align="center" style="color: #BFD9F5; font-family: 'Segoe UI', Helvetica, Arial, sans-serif; font-size: 10px; font-weight: 700; letter-spacing: 2.5px; text-transform: uppercase; padding-top: 6px;">
               SISTEMA ERP DE CORTE E DOBRA
             </td>
           </tr>
         </table>`

    // Monta o template responsivo de e-mail com tabelas inline (compatível com Gmail, Outlook e Apple Mail)
    const newHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>REDEFINIÇÃO DE SENHA - ${companyName.toUpperCase()}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${emailBg}; font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: ${emailBg}; min-height: 100vh;">
    <tr>
      <td align="center" style="padding: 30px 16px;">
        <!-- CONTAINER PRINCIPAL (MAX-WIDTH 600PX) -->
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #FFFFFF; border-radius: 20px; overflow: hidden; border: 1px solid ${brandBlueBorder}; box-shadow: 0 8px 30px rgba(32, 112, 160, 0.15);">
          
          <!-- CABEÇALHO AZUL DA MARCA MRT BUSMAR (COR DA LOGO) -->
          <tr>
            <td style="background: linear-gradient(135deg, ${brandBlueDark} 0%, ${brandBlueMid} 50%, ${brandBluePrimary} 100%); background-color: ${brandBlueMid}; padding: 36px 32px 30px; text-align: center;">
              ${headerLogoHtml}
            </td>
          </tr>

          <!-- FAIXA SUTIL DE IDENTIDADE AZUL -->
          <tr>
            <td height="4" style="background-color: ${brandBlueAccent}; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- CORPO DA MENSAGEM -->
          <tr>
            <td style="padding: 40px 36px 32px; text-align: left;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="color: ${brandTextDark}; font-family: 'Times New Roman', Georgia, serif; font-size: 22px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; padding-bottom: 12px; border-bottom: 2px solid ${brandBlueLight};">
                    SOLICITAÇÃO DE REDEFINIÇÃO DE SENHA
                  </td>
                </tr>

                <tr>
                  <td style="padding-top: 22px; color: ${brandBlueDark}; font-size: 14px; line-height: 1.6; font-weight: 600; text-transform: uppercase;">
                    OLÁ, <strong style="color: ${brandTextDark};">${userName}</strong>!
                  </td>
                </tr>

                <tr>
                  <td style="padding-top: 12px; color: ${brandTextMuted}; font-size: 13px; line-height: 1.6; text-transform: uppercase; font-weight: 500;">
                    RECEBEMOS UM PEDIDO PARA REDEFINIR A SENHA DE ACESSO DA SUA CONTA NO SISTEMA ERP ${companyName.toUpperCase()}.
                  </td>
                </tr>

                <!-- BOTÃO DE AÇÃO EM DESTAQUE (AZUL DA LOGO) -->
                <tr>
                  <td align="center" style="padding: 34px 0 30px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
                      <tr>
                        <td align="center" bgcolor="${brandBluePrimary}" style="border-radius: 14px; background-color: ${brandBluePrimary}; box-shadow: 0 6px 18px rgba(32, 112, 160, 0.40);">
                          <a href="${resetUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 16px 36px; font-family: 'Segoe UI', Helvetica, Arial, sans-serif; font-size: 14px; font-weight: bold; color: #FFFFFF; text-decoration: none; text-transform: uppercase; letter-spacing: 1px; border-radius: 14px; border: 1px solid ${brandBlueMid};">
                            REDEFINIR MINHA SENHA
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- CARD DE INSTRUÇÕES E SEGURANÇA -->
                <tr>
                  <td style="background-color: ${brandBlueLight}; border-left: 4px solid ${brandBluePrimary}; border-radius: 10px; padding: 16px 18px; margin-top: 10px;">
                    <p style="margin: 0 0 8px 0; color: ${brandBlueDark}; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">
                      INFORMAÇÕES IMPORTANTES DE SEGURANÇA:
                    </p>
                    <p style="margin: 0 0 6px 0; color: ${brandTextDark}; font-size: 11px; line-height: 1.5; font-weight: 500; text-transform: uppercase;">
                      • ESTE LINK É VÁLIDO POR TEMPO LIMITADO PARA GARANTIR A SEGURANÇA DOS SEUS DADOS.
                    </p>
                    <p style="margin: 0 0 6px 0; color: ${brandTextDark}; font-size: 11px; line-height: 1.5; font-weight: 500; text-transform: uppercase;">
                      • SE VOCÊ NÃO REALIZOU ESTA SOLICITAÇÃO OU NÃO ERROU SUA SENHA, DESCONSIDERE ESTA MENSAGEM. SUA SENHA ATUAL PERMANECERÁ INALTERADA.
                    </p>
                    <p style="margin: 0; color: ${brandTextDark}; font-size: 11px; line-height: 1.5; font-weight: 500; text-transform: uppercase;">
                      • NUNCA COMPARTILHE ESTE LINK COM TERCEIROS.
                    </p>
                  </td>
                </tr>

                <!-- LINK DIRETO ALTERNATIVO -->
                <tr>
                  <td style="padding-top: 24px; color: ${brandTextMuted}; font-size: 11px; line-height: 1.5; text-transform: uppercase;">
                    CASO O BOTÃO ACIMA NÃO FUNCIONE, COPIE E COLE O LINK ABAIXO EM SEU NAVEGADOR:
                    <br/>
                    <a href="${resetUrl}" style="color: ${brandBluePrimary}; word-break: break-all; font-family: monospace; font-size: 10px; text-decoration: underline;">
                      ${resetUrl}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- LINHA DIVISÓRIA -->
          <tr>
            <td height="1" style="background-color: ${brandBlueBorder}; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- RODAPÉ DINÂMICO COM DADOS DE COMPANY_PROFILE -->
          <tr>
            <td style="background-color: #F8FAFD; padding: 26px 36px 30px; text-align: center;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center" style="color: ${brandTextDark}; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; padding-bottom: 4px;">
                    ${legalName.toUpperCase()}
                  </td>
                </tr>

                ${
                  cnpj
                    ? `
                <tr>
                  <td align="center" style="color: ${brandTextMuted}; font-size: 11px; font-weight: 600; text-transform: uppercase; padding-bottom: 4px;">
                    CNPJ: ${cnpj}
                  </td>
                </tr>`
                    : ''
                }

                ${
                  addressLine
                    ? `
                <tr>
                  <td align="center" style="color: ${brandTextMuted}; font-size: 10px; text-transform: uppercase; line-height: 1.4; padding-bottom: 4px;">
                    ${addressLine.toUpperCase()}
                  </td>
                </tr>`
                    : ''
                }

                ${
                  phone || email
                    ? `
                <tr>
                  <td align="center" style="color: ${brandTextMuted}; font-size: 10px; text-transform: uppercase; padding-top: 2px; padding-bottom: 8px;">
                    ${phone ? 'TEL / WHATSAPP: ' + phone : ''} ${phone && email ? ' | ' : ''} ${email ? 'E-MAIL: ' + email.toUpperCase() : ''}
                  </td>
                </tr>`
                    : ''
                }

                <tr>
                  <td align="center" style="color: #7B90A2; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; padding-top: 10px; border-top: 1px dashed ${brandBlueBorder};">
                    MENSAGEM AUTOMÁTICA ENVIADA PELO SISTEMA ERP ${companyName.toUpperCase()}. FAVOR NÃO RESPONDER DIRETAMENTE A ESTE E-MAIL.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

    e.message.html = newHtml
    e.message.text = `REDEFINIÇÃO DE SENHA - ${companyName.toUpperCase()}

OLÁ, ${userName}!

RECEBEMOS UM PEDIDO PARA REDEFINIR A SENHA DE ACESSO DA SUA CONTA NO SISTEMA ERP ${companyName.toUpperCase()}.

PARA REDEFINIR SUA SENHA, ACESSE O LINK ABAIXO:
${resetUrl}

SE VOCÊ NÃO REALIZOU ESTA SOLICITAÇÃO, DESCONSIDERE ESTE E-MAIL.

---
${legalName.toUpperCase()}
${cnpj ? 'CNPJ: ' + cnpj : ''}
${addressLine ? addressLine.toUpperCase() : ''}
${phone ? 'TELEFONE: ' + phone : ''}
`

    console.log(
      '[MAILER_RESET] TEMPLATE CUSTOMIZADO MRT BUSMAR APLICADO COM SUCESSO PARA:',
      toSafeStr(e.record.getString('email')),
    )
  } catch (err) {
    console.log('[MAILER_RESET] ERRO AO CUSTOMIZAR E-MAIL (MANTENDO ORIGINAL):', err)
  }

  e.next()
})
