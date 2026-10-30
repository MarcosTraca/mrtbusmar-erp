/// <reference path="../pb_data/types.d.ts" />

/**
 * Endpoint do ERP MRT Busmar para ZERAGEM CONTROLADA DE DADOS.
 * Rota: POST /backend/v1/mrt/zerar-dados
 *
 * Exclusivo para ADMINISTRADOR AUTENTICADO.
 * Alvos suportados:
 * 1. "clientes"
 * 2. "ordens_servico"
 * 3. "propostas"
 *
 * Gotcha Goja do PocketBase:
 * - Converter valores com String() antes de qualquer método de string.
 * - Tratar erros com mensagem em CAIXA ALTA.
 */
routerAdd('POST', '/backend/v1/mrt/zerar-dados', (e) => {
  const toSafeStr = (v) => {
    if (v === undefined || v === null) return ''
    const s = String(v)
    if (s.indexOf('function') !== -1 && s.indexOf('[native code]') !== -1) {
      return ''
    }
    return s
  }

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

  const isUserStrictAdmin = (authRec) => {
    if (!authRec) return false
    const emailStr = extractAuthEmail(authRec)

    if (
      emailStr === 'marcostraca@icloud.com' ||
      emailStr === 'marcos@mrtbusmar.com.br' ||
      (emailStr && emailStr.indexOf('admin') !== -1)
    ) {
      return true
    }

    try {
      if (typeof authRec.getString === 'function') {
        const role = toSafeStr(authRec.getString('role')).toLowerCase()
        if (role === 'admin' || role === 'administrador') return true
      }
    } catch (_) {}

    try {
      if (authRec.getBool && authRec.getBool('is_admin') === true) {
        return true
      }
    } catch (_) {}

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

        if (isAdminRole) {
          return true
        }
      }
    } catch (err) {
      console.log('[ZERAR_DADOS] ERRO AO CHECAR PRIVILÉGIO DO ADMINISTRADOR:', err)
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
    console.log('[ZERAR_DADOS] BLOQUEIO: USUÁRIO NÃO AUTENTICADO')
    return e.json(401, {
      success: false,
      message: 'ÁREA EXCLUSIVA DO ADMINISTRADOR: USUÁRIO NÃO AUTENTICADO.',
    })
  }

  const isAdmin = isUserStrictAdmin(authRecord)
  const callerEmail = extractAuthEmail(authRecord)

  if (!isAdmin) {
    console.log('[ZERAR_DADOS] BLOQUEIO: ACESSO NEGADO PARA', callerEmail || authRecord.id)
    return e.json(403, {
      success: false,
      message: 'ÁREA EXCLUSIVA DO ADMINISTRADOR: VOCÊ NÃO TEM PERMISSÃO PARA EXECUTAR ESTA AÇÃO.',
    })
  }

  // 2. Extrair parâmetros do corpo
  const body = extractBody()
  const target = toSafeStr(body.target).trim().toLowerCase()
  const confirmationPhrase = toSafeStr(body.confirmationPhrase).trim().toUpperCase()

  // Frase canônica de confirmação
  const EXPECTED_PHRASE = 'APAGAR TUDO'
  if (confirmationPhrase !== EXPECTED_PHRASE) {
    return e.json(400, {
      success: false,
      message: 'FRASE DE CONFIRMAÇÃO INCORRETA. DIGITE EXATAMENTE "APAGAR TUDO" PARA PROSSEGUIR.',
    })
  }

  const deletedCounts = {}

  // Helper de remoção em lote de uma coleção inteira com contagem
  const truncateFullCollection = (colName) => {
    try {
      const col = $app.findCollectionByNameOrId(colName)
      if (!col) return 0
      const count = Number($app.countRecords(colName)) || 0
      if (count > 0) {
        $app.truncateCollection(col)
      }
      return count
    } catch (err) {
      console.log(`[ZERAR_DADOS] ERRO AO LIMPAR COLEÇÃO ${colName}:`, err)
      throw new Error(`FALHA AO LIMPAR ${colName.toUpperCase()}: ${toSafeStr(err)}`)
    }
  }

  // Helper para remoção condicional por filtro com paginação
  const deleteByFilter = (colName, filter) => {
    let totalDeleted = 0
    try {
      while (true) {
        const records = $app.findRecordsByFilter(colName, filter, '-created', 100, 0)
        if (!records || records.length === 0) break
        for (let i = 0; i < records.length; i++) {
          $app.delete(records[i])
          totalDeleted++
        }
      }
    } catch (err) {
      console.log(`[ZERAR_DADOS] ERRO AO EXCLUIR REGISTROS FILTRADOS EM ${colName}:`, err)
      throw new Error(`FALHA AO EXCLUIR VÍNCULOS EM ${colName.toUpperCase()}: ${toSafeStr(err)}`)
    }
    return totalDeleted
  }

  try {
    if (target === 'clientes') {
      // 1. ZERAR CLIENTES
      // Vinculados diretos do cliente:
      // - client_notes (todas notas de clientes)
      // - billing_release_history (todo histórico de liberação)
      // - credit_analysis_history (todo histórico de análise de crédito)
      // - movements (todas movimentações vinculadas aos clientes)
      // - crm_atividades vinculadas a clientes: cliente != ''
      // - crm_leads: desvincular cliente_convertido (ou registros vinculados)
      // - commission_records: comissões vinculadas a clientes
      // - finance_entries vinculadas a clientes sem OS
      // - clientes (todos os clientes)

      deletedCounts['client_notes'] = truncateFullCollection('client_notes')
      deletedCounts['billing_release_history'] = truncateFullCollection('billing_release_history')
      deletedCounts['credit_analysis_history'] = truncateFullCollection('credit_analysis_history')
      deletedCounts['movements'] = deleteByFilter('movements', "client != ''")
      deletedCounts['crm_atividades'] = deleteByFilter('crm_atividades', "cliente != ''")
      deletedCounts['commission_records'] = deleteByFilter('commission_records', "client != ''")
      deletedCounts['crm_pos_venda'] = deleteByFilter('crm_pos_venda', "client != ''")

      // Limpar campo cliente_convertido nos leads que apontam para clientes
      try {
        const convertedLeads = $app.findRecordsByFilter(
          'crm_leads',
          "cliente_convertido != ''",
          '',
          500,
          0,
        )
        for (let i = 0; i < convertedLeads.length; i++) {
          convertedLeads[i].set('cliente_convertido', '')
          $app.save(convertedLeads[i])
        }
      } catch (leadErr) {
        console.log('[ZERAR_DADOS] AVISO AO LIMPAR CLIENTE_CONVERTIDO EM CRM_LEADS:', leadErr)
      }

      // Remover vínculos em finance_entries caso não estejam vinculados a OS
      deletedCounts['finance_entries'] = deleteByFilter(
        'finance_entries',
        "client != '' && (service_order = '' || service_order = null)",
      )

      // Por fim, apagar todos os clientes
      deletedCounts['clients'] = truncateFullCollection('clients')

      console.log(
        '[ZERAR_DADOS] CLIENTES ZERADOS COM SUCESSO PELO ADMIN:',
        callerEmail,
        JSON.stringify(deletedCounts),
      )

      return e.json(200, {
        success: true,
        target: 'clientes',
        targetLabel: 'CLIENTES E VÍNCULOS',
        deletedCounts: deletedCounts,
        message: 'TODOS OS CLIENTES E REGISTROS VINCULADOS FORAM APAGADOS COM SUCESSO.',
      })
    } else if (target === 'ordens_servico') {
      // 2. ZERAR ORDENS DE SERVIÇO
      // Vinculados diretos da OS:
      // - order_history (histórico completo da OS)
      // - production_allocations (distribuição e unidades de produção da OS)
      // - finance_history (histórico de financeiro originado da OS)
      // - finance_entries (lançamentos a receber/pagar originados da OS: service_order != '' || order_number != '')
      // - crm_pos_venda (pós-venda vinculado à OS: service_order != '')
      // - notifications (notificações vinculadas à OS: service_order != '')
      // - commission_records (comissões vinculadas à OS: order_number != '')
      // - service_orders (todas as ordens de serviço)

      deletedCounts['order_history'] = truncateFullCollection('order_history')
      deletedCounts['production_allocations'] = truncateFullCollection('production_allocations')

      // Finance entries originadas de OS
      try {
        const finEntries = $app.findRecordsByFilter(
          'finance_entries',
          "service_order != '' || order_number != ''",
          '',
          500,
          0,
        )
        let finHistDeleted = 0
        let finDeleted = 0
        for (let i = 0; i < finEntries.length; i++) {
          const fid = finEntries[i].id
          // Deleta histórico deste lançamento financeiro
          try {
            const hists = $app.findRecordsByFilter(
              'finance_history',
              `entry_id = '${fid}'`,
              '',
              100,
              0,
            )
            for (let h = 0; h < hists.length; h++) {
              $app.delete(hists[h])
              finHistDeleted++
            }
          } catch (_) {}
          $app.delete(finEntries[i])
          finDeleted++
        }
        deletedCounts['finance_history'] = finHistDeleted
        deletedCounts['finance_entries'] = finDeleted
      } catch (finErr) {
        console.log('[ZERAR_DADOS] AVISO AO LIMPAR FINANCE_ENTRIES DA OS:', finErr)
      }

      deletedCounts['crm_pos_venda'] = deleteByFilter('crm_pos_venda', "service_order != ''")
      deletedCounts['notifications'] = deleteByFilter('notifications', "service_order != ''")
      deletedCounts['commission_records'] = deleteByFilter(
        'commission_records',
        "order_number != ''",
      )

      // Por fim, apagar todas as ordens de serviço
      deletedCounts['service_orders'] = truncateFullCollection('service_orders')

      console.log(
        '[ZERAR_DADOS] ORDENS DE SERVIÇO ZERADAS COM SUCESSO PELO ADMIN:',
        callerEmail,
        JSON.stringify(deletedCounts),
      )

      return e.json(200, {
        success: true,
        target: 'ordens_servico',
        targetLabel: 'ORDENS DE SERVIÇO E VÍNCULOS',
        deletedCounts: deletedCounts,
        message: 'TODAS AS ORDENS DE SERVIÇO E REGISTROS VINCULADOS FORAM APAGADOS COM SUCESSO.',
      })
    } else if (target === 'propostas') {
      // 3. ZERAR PROPOSTAS
      // Vinculados diretos de propostas:
      // - proposal_history (histórico completo de propostas)
      // - notifications vinculadas à proposta: service_proposal != ''
      // - service_proposals (todas as propostas com itens, parcelas, volumes, anexos e comentários embutidos)

      deletedCounts['proposal_history'] = truncateFullCollection('proposal_history')
      deletedCounts['notifications'] = deleteByFilter('notifications', "service_proposal != ''")

      // Se houver ordens de serviço apontando para propostas (ref_proposal_number), desvincula o ref para evitar quebra
      try {
        const linkedOrders = $app.findRecordsByFilter(
          'service_orders',
          "ref_proposal_number != ''",
          '',
          500,
          0,
        )
        for (let i = 0; i < linkedOrders.length; i++) {
          linkedOrders[i].set('ref_proposal_number', '')
          $app.save(linkedOrders[i])
        }
      } catch (ordRefErr) {
        console.log('[ZERAR_DADOS] AVISO AO DESVINCULAR REF_PROPOSAL_NUMBER DE ORDENS:', ordRefErr)
      }

      // Por fim, apagar todas as propostas de serviço
      deletedCounts['service_proposals'] = truncateFullCollection('service_proposals')

      console.log(
        '[ZERAR_DADOS] PROPOSTAS ZERADAS COM SUCESSO PELO ADMIN:',
        callerEmail,
        JSON.stringify(deletedCounts),
      )

      return e.json(200, {
        success: true,
        target: 'propostas',
        targetLabel: 'PROPOSTAS DE SERVIÇO E VÍNCULOS',
        deletedCounts: deletedCounts,
        message: 'TODAS AS PROPOSTAS DE SERVIÇO E REGISTROS VINCULADOS FORAM APAGADOS COM SUCESSO.',
      })
    } else {
      return e.json(400, {
        success: false,
        message:
          'ALVO DE ZERAGEM INVÁLIDO. ESCOLHA ENTRE "CLIENTES", "ORDENS_SERVICO" OU "PROPOSTAS".',
      })
    }
  } catch (err) {
    const rawMsg = toSafeStr(err && err.message ? err.message : err).toUpperCase()
    console.log('[ZERAR_DADOS] ERRO CRÍTICO NA EXECUÇÃO:', rawMsg)
    return e.json(500, {
      success: false,
      message: `ERRO AO ZERAR DADOS: ${rawMsg}`,
    })
  }
})
