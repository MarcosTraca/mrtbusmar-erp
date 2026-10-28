/// <reference path="../pb_data/types.d.ts" />

/**
 * Endpoint para definição / redefinição de senha de colaboradores pelo ERP MRT Busmar.
 * Rota: POST /api/mrt/set-collaborator-password
 *
 * Requisitos:
 * - Usuário autenticado via Authorization header / e.auth.
 * - Usuário deve possuir permissão de ADMINISTRADOR ou FINANCEIRO.
 * - Parâmetros esperados no body (JSON):
 *     { sellerId, email, name, newPassword, unidade }
 * - Execução com privilégio total ($app):
 *     - Atualiza ou cria o registro na coleção users.
 *     - Sincroniza o vínculo em seller_accounts.
 *     - Atualiza o colaborador em sellers (user_account e has_login=true).
 * - Todas as mensagens de erro e sucesso em CAIXA ALTA.
 */
routerAdd('POST', '/backend/v1/mrt/set-collaborator-password', (e) => {
  // 1. Identificar usuário autenticado
  let authRecord = e.auth
  if (!authRecord) {
    try {
      const authHeader = e.request.header.get('Authorization') || ''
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

  const callerEmail = (authRecord.email || authRecord.getString('email') || '').trim().toLowerCase()

  // 2. Verificação de permissão: Administrador ou Financeiro
  let isAuthorized = false

  // Bypass para admin padrão do sistema ou role admin
  if (
    callerEmail === 'marcostraca@icloud.com' ||
    callerEmail === 'marcos@mrtbusmar.com.br' ||
    callerEmail.includes('admin') ||
    authRecord.getString('role') === 'admin'
  ) {
    isAuthorized = true
  }

  if (!isAuthorized) {
    try {
      const callerSeller = $app.findFirstRecordByFilter('sellers', `email = '${callerEmail}'`)
      if (callerSeller) {
        const role = (callerSeller.getString('role') || '').toLowerCase()
        const deptId = callerSeller.getString('department')
        let deptName = ''
        if (deptId) {
          try {
            const deptRecord = $app.findRecordById('departments', deptId)
            if (deptRecord) {
              deptName = (deptRecord.getString('name') || '').toLowerCase()
            }
          } catch (_) {}
        }

        const isAdminRole =
          role.includes('admin') ||
          deptName.includes('admin') ||
          role.includes('diretor') ||
          deptName.includes('diretoria')

        const isFinanceiroRole =
          role.includes('financ') ||
          deptName.includes('financ') ||
          role.includes('fatur') ||
          deptName.includes('fatur')

        if (isAdminRole || isFinanceiroRole) {
          isAuthorized = true
        }
      }
    } catch (err) {
      console.log('[SET_COLLABORATOR_PASSWORD] AVISO AO BUSCAR SELLER DO SOLICITANTE:', err)
    }
  }

  if (!isAuthorized) {
    console.log('[SET_COLLABORATOR_PASSWORD] BLOQUEIO: USUÁRIO', callerEmail, 'SEM PERMISSÃO')
    return e.json(403, {
      success: false,
      message: 'BLOQUEIO: APENAS ADMINISTRADOR OU FINANCEIRO PODE DEFINIR SENHA DE COLABORADOR.',
    })
  }

  // 3. Leitura e validação do corpo da requisição
  let body = {}
  try {
    if (e.requestInfo && typeof e.requestInfo === 'function') {
      const info = e.requestInfo()
      if (info && info.body) {
        body = info.body
      }
    }
  } catch (_) {}

  if (!body || Object.keys(body).length === 0) {
    try {
      const raw = toString(e.request.body)
      if (raw) {
        body = JSON.parse(raw)
      }
    } catch (_) {}
  }

  const sellerId = (body.sellerId || '').trim()
  const email = (body.email || '').trim().toLowerCase()
  const name = (body.name || '').trim()
  const newPassword = body.newPassword ? String(body.newPassword) : ''
  const unidade = body.unidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'

  if (!email) {
    console.log('[SET_COLLABORATOR_PASSWORD] ERRO: E-MAIL NÃO INFORMADO')
    return e.json(400, {
      success: false,
      message: 'E-MAIL DO COLABORADOR É OBRIGATÓRIO PARA CADASTRAR O LOGIN.',
    })
  }

  if (!newPassword || newPassword.length < 6) {
    console.log('[SET_COLLABORATOR_PASSWORD] ERRO: SENHA MUITO CURTA PARA O EMAIL:', email)
    return e.json(400, {
      success: false,
      message: 'A SENHA DEVE TER NO MÍNIMO 6 CARACTERES.',
    })
  }

  // 4. Criação ou atualização do usuário em users com privilégio total ($app)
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
    const rawMsg = (saveErr && saveErr.message ? saveErr.message : String(saveErr)).toUpperCase()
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

  // 5. Atualizar ou criar vínculo em seller_accounts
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

  // 6. Atualizar colaborador em sellers (user_account e has_login = true)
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
