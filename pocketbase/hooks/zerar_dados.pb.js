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
 * 4. "transferencias_materiais"
 * 5. "sistema_completo" (ZERAGEM TOTAL DA MOVIMENTAÇÃO — confirmação exclusiva: "ZERAR")
 *
 * Modos suportados:
 * - "tudo": apaga todos os registros do alvo e sua cascata completa.
 * - "periodo": apaga APENAS registros do alvo dentro do intervalo [startDate, endDate]
 *              e os vínculos em cascata desses registros específicos.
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
  const mode = toSafeStr(body.mode).trim().toLowerCase() === 'periodo' ? 'periodo' : 'tudo'
  const rawStartDate = toSafeStr(body.startDate).trim()
  const rawEndDate = toSafeStr(body.endDate).trim()

  // Frase canônica de confirmação (mantida obrigatória em ambos os modos).
  // A zeragem do sistema completo usa frase exclusiva "ZERAR".
  const EXPECTED_PHRASE = target === 'sistema_completo' ? 'ZERAR' : 'APAGAR TUDO'
  if (confirmationPhrase !== EXPECTED_PHRASE) {
    return e.json(400, {
      success: false,
      message:
        target === 'sistema_completo'
          ? 'FRASE DE CONFIRMAÇÃO INCORRETA. DIGITE EXATAMENTE "ZERAR" PARA PROSSEGUIR.'
          : 'FRASE DE CONFIRMAÇÃO INCORRETA. DIGITE EXATAMENTE "APAGAR TUDO" PARA PROSSEGUIR.',
    })
  }

  // Validação das datas no modo período (formato YYYY-MM-DD)
  let periodStartUtc = ''
  let periodEndUtc = ''
  let displayPeriodStr = ''

  if (mode === 'periodo') {
    if (!rawStartDate || !rawEndDate) {
      return e.json(400, {
        success: false,
        message: 'NO MODO POR PERÍODO, A DATA INICIAL E A DATA FINAL SÃO OBRIGATÓRIAS.',
      })
    }
    if (rawStartDate > rawEndDate) {
      return e.json(400, {
        success: false,
        message: 'A DATA INICIAL NÃO PODE SER POSTERIOR À DATA FINAL.',
      })
    }

    periodStartUtc = `${rawStartDate} 00:00:00.000Z`
    periodEndUtc = `${rawEndDate} 23:59:59.999Z`

    // Formatar DD/MM/AAAA para resumo
    const formatBrDate = (dtStr) => {
      const parts = dtStr.split('-')
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`
      }
      return dtStr
    }
    displayPeriodStr = `${formatBrDate(rawStartDate)} A ${formatBrDate(rawEndDate)}`
  }

  const deletedCounts = {}

  // Helper de remoção em lote de uma coleção inteira com contagem (modo "tudo")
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

  // Helper para buscar todos os registros de uma coleção por filtro
  const fetchAllByFilter = (colName, filter) => {
    const list = []
    let page = 0
    const limit = 200
    while (true) {
      const chunk = $app.findRecordsByFilter(colName, filter, '-created', limit, page * limit)
      if (!chunk || chunk.length === 0) break
      for (let i = 0; i < chunk.length; i++) {
        list.push(chunk[i])
      }
      if (chunk.length < limit) break
      page++
    }
    return list
  }

  // Helper para apagar registros em chunks com operador IN / OR
  const deleteByFieldInList = (colName, fieldName, idList) => {
    if (!idList || idList.length === 0) return 0
    let total = 0
    const chunkSize = 40
    for (let i = 0; i < idList.length; i += chunkSize) {
      const slice = idList.slice(i, i + chunkSize)
      const subFilter = slice.map((id) => `${fieldName} = '${id}'`).join(' || ')
      total += deleteByFilter(colName, subFilter)
    }
    return total
  }

  try {
    if (target === 'clientes') {
      // =========================================================================
      // 1. ZERAR CLIENTES
      // =========================================================================
      if (mode === 'tudo') {
        deletedCounts['client_notes'] = truncateFullCollection('client_notes')
        deletedCounts['billing_release_history'] = truncateFullCollection('billing_release_history')
        deletedCounts['credit_analysis_history'] = truncateFullCollection('credit_analysis_history')
        deletedCounts['movements'] = deleteByFilter('movements', "client != ''")
        deletedCounts['crm_atividades'] = deleteByFilter('crm_atividades', "cliente != ''")
        deletedCounts['commission_records'] = deleteByFilter('commission_records', "client != ''")
        deletedCounts['crm_pos_venda'] = deleteByFilter('crm_pos_venda', "client != ''")

        // Limpar campo cliente_convertido nos leads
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

        // Lançamentos financeiros vinculados a clientes sem OS
        deletedCounts['finance_entries'] = deleteByFilter(
          'finance_entries',
          "client != '' && (service_order = '' || service_order = null)",
        )

        // Apagar todos os clientes
        deletedCounts['clients'] = truncateFullCollection('clients')

        console.log(
          '[ZERAR_DADOS] CLIENTES ZERADOS (TUDO) COM SUCESSO PELO ADMIN:',
          callerEmail,
          JSON.stringify(deletedCounts),
        )

        return e.json(200, {
          success: true,
          target: 'clientes',
          targetLabel: 'CLIENTES E VÍNCULOS',
          mode: 'tudo',
          periodLabel: null,
          deletedCounts: deletedCounts,
          message: 'TODOS OS CLIENTES E REGISTROS VINCULADOS FORAM APAGADOS COM SUCESSO.',
        })
      } else {
        // MODO PERÍODO: apenas clientes com created dentro do intervalo
        const clientFilter = `created >= '${periodStartUtc}' && created <= '${periodEndUtc}'`
        const targetClients = fetchAllByFilter('clients', clientFilter)
        const targetClientIds = targetClients.map((c) => c.id)

        if (targetClientIds.length === 0) {
          return e.json(200, {
            success: true,
            target: 'clientes',
            targetLabel: 'CLIENTES E VÍNCULOS',
            mode: 'periodo',
            periodLabel: displayPeriodStr,
            startDate: rawStartDate,
            endDate: rawEndDate,
            deletedCounts: {
              clients: 0,
              client_notes: 0,
              billing_release_history: 0,
              credit_analysis_history: 0,
              movements: 0,
              crm_atividades: 0,
              commission_records: 0,
              crm_pos_venda: 0,
              finance_entries: 0,
            },
            message: `NENHUM CLIENTE ENCONTRADO NO PERÍODO DE ${displayPeriodStr}. NENHUM REGISTRO FOI APAGADO.`,
          })
        }

        // Cascata SOMENTE dos clientes do período
        deletedCounts['client_notes'] = deleteByFieldInList(
          'client_notes',
          'client',
          targetClientIds,
        )
        deletedCounts['billing_release_history'] = deleteByFieldInList(
          'billing_release_history',
          'client',
          targetClientIds,
        )
        deletedCounts['credit_analysis_history'] = deleteByFieldInList(
          'credit_analysis_history',
          'client',
          targetClientIds,
        )
        deletedCounts['movements'] = deleteByFieldInList('movements', 'client', targetClientIds)
        deletedCounts['crm_atividades'] = deleteByFieldInList(
          'crm_atividades',
          'cliente',
          targetClientIds,
        )
        deletedCounts['commission_records'] = deleteByFieldInList(
          'commission_records',
          'client',
          targetClientIds,
        )
        deletedCounts['crm_pos_venda'] = deleteByFieldInList(
          'crm_pos_venda',
          'client',
          targetClientIds,
        )

        // Desvincular leads convertidos desses clientes
        try {
          for (let i = 0; i < targetClientIds.length; i++) {
            const cid = targetClientIds[i]
            const leads = $app.findRecordsByFilter(
              'crm_leads',
              `cliente_convertido = '${cid}'`,
              '',
              50,
              0,
            )
            for (let l = 0; l < leads.length; l++) {
              leads[l].set('cliente_convertido', '')
              $app.save(leads[l])
            }
          }
        } catch (leadErr) {
          console.log('[ZERAR_DADOS] AVISO AO DESVINCULAR CRM_LEADS NO PERÍODO:', leadErr)
        }

        // Finance entries vinculadas exclusivamente aos clientes do período sem OS
        let finDeletedCount = 0
        try {
          const chunkSize = 40
          for (let i = 0; i < targetClientIds.length; i += chunkSize) {
            const slice = targetClientIds.slice(i, i + chunkSize)
            const subFilter = `(${slice.map((id) => `client = '${id}'`).join(' || ')}) && (service_order = '' || service_order = null)`
            finDeletedCount += deleteByFilter('finance_entries', subFilter)
          }
        } catch (finErr) {
          console.log(
            '[ZERAR_DADOS] AVISO AO LIMPAR FINANCE_ENTRIES DO CLIENTE NO PERÍODO:',
            finErr,
          )
        }
        deletedCounts['finance_entries'] = finDeletedCount

        // Apagar os clientes do período
        let clientsDeleted = 0
        for (let i = 0; i < targetClients.length; i++) {
          try {
            $app.delete(targetClients[i])
            clientsDeleted++
          } catch (delErr) {
            console.log(`[ZERAR_DADOS] ERRO AO APAGAR CLIENTE ${targetClients[i].id}:`, delErr)
          }
        }
        deletedCounts['clients'] = clientsDeleted

        console.log(
          `[ZERAR_DADOS] CLIENTES ZERADOS NO PERÍODO ${displayPeriodStr} PELO ADMIN:`,
          callerEmail,
          JSON.stringify(deletedCounts),
        )

        return e.json(200, {
          success: true,
          target: 'clientes',
          targetLabel: 'CLIENTES E VÍNCULOS',
          mode: 'periodo',
          periodLabel: displayPeriodStr,
          startDate: rawStartDate,
          endDate: rawEndDate,
          deletedCounts: deletedCounts,
          message: `CLIENTES E VÍNCULOS CADASTRADOS NO PERÍODO DE ${displayPeriodStr} FORAM APAGADOS COM SUCESSO.`,
        })
      }
    } else if (target === 'ordens_servico') {
      // =========================================================================
      // 2. ZERAR ORDENS DE SERVIÇO
      // =========================================================================
      if (mode === 'tudo') {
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

        deletedCounts['service_orders'] = truncateFullCollection('service_orders')

        console.log(
          '[ZERAR_DADOS] ORDENS DE SERVIÇO ZERADAS (TUDO) COM SUCESSO PELO ADMIN:',
          callerEmail,
          JSON.stringify(deletedCounts),
        )

        return e.json(200, {
          success: true,
          target: 'ordens_servico',
          targetLabel: 'ORDENS DE SERVIÇO E VÍNCULOS',
          mode: 'tudo',
          periodLabel: null,
          deletedCounts: deletedCounts,
          message: 'TODAS AS ORDENS DE SERVIÇO E REGISTROS VINCULADOS FORAM APAGADOS COM SUCESSO.',
        })
      } else {
        // MODO PERÍODO: ordens de serviço do intervalo
        // Campo de data da OS: issue_date (data de emissão) com fallback para created
        const orderFilter = `(issue_date >= '${periodStartUtc}' && issue_date <= '${periodEndUtc}') || ((issue_date = '' || issue_date = null) && created >= '${periodStartUtc}' && created <= '${periodEndUtc}')`
        const targetOrders = fetchAllByFilter('service_orders', orderFilter)
        const targetOrderIds = targetOrders.map((o) => o.id)
        const targetOrderNumbers = targetOrders
          .map((o) => toSafeStr(o.getString('number')).trim())
          .filter((n) => n.length > 0)

        if (targetOrderIds.length === 0) {
          return e.json(200, {
            success: true,
            target: 'ordens_servico',
            targetLabel: 'ORDENS DE SERVIÇO E VÍNCULOS',
            mode: 'periodo',
            periodLabel: displayPeriodStr,
            startDate: rawStartDate,
            endDate: rawEndDate,
            deletedCounts: {
              service_orders: 0,
              order_history: 0,
              production_allocations: 0,
              finance_entries: 0,
              finance_history: 0,
              crm_pos_venda: 0,
              notifications: 0,
              commission_records: 0,
            },
            message: `NENHUMA ORDEM DE SERVIÇO ENCONTRADA NO PERÍODO DE ${displayPeriodStr}. NENHUM REGISTRO FOI APAGADO.`,
          })
        }

        // 1. Histórico da OS
        deletedCounts['order_history'] = deleteByFieldInList(
          'order_history',
          'order_id',
          targetOrderIds,
        )

        // 2. Alocações de Produção
        deletedCounts['production_allocations'] = deleteByFieldInList(
          'production_allocations',
          'service_order',
          targetOrderIds,
        )

        // 3. Financeiro da OS (finance_entries e finance_history)
        let finDeletedCount = 0
        let finHistDeletedCount = 0
        try {
          const chunkSize = 30
          for (let i = 0; i < targetOrderIds.length; i += chunkSize) {
            const idSlice = targetOrderIds.slice(i, i + chunkSize)
            const numSlice = targetOrderNumbers.slice(i, i + chunkSize)

            let idCond = idSlice.map((id) => `service_order = '${id}'`).join(' || ')
            let numCond = numSlice.map((num) => `order_number = '${num}'`).join(' || ')
            let fullCond = idCond
            if (numCond) {
              fullCond = fullCond ? `(${idCond}) || (${numCond})` : numCond
            }

            if (fullCond) {
              const matchedEntries = fetchAllByFilter('finance_entries', fullCond)
              for (let fe = 0; fe < matchedEntries.length; fe++) {
                const fid = matchedEntries[fe].id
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
                    finHistDeletedCount++
                  }
                } catch (_) {}
                $app.delete(matchedEntries[fe])
                finDeletedCount++
              }
            }
          }
        } catch (finErr) {
          console.log('[ZERAR_DADOS] AVISO AO LIMPAR FINANCE_ENTRIES DA OS NO PERÍODO:', finErr)
        }
        deletedCounts['finance_history'] = finHistDeletedCount
        deletedCounts['finance_entries'] = finDeletedCount

        // 4. CRM Pós-Venda
        deletedCounts['crm_pos_venda'] = deleteByFieldInList(
          'crm_pos_venda',
          'service_order',
          targetOrderIds,
        )

        // 5. Notificações vinculadas à OS
        deletedCounts['notifications'] = deleteByFieldInList(
          'notifications',
          'service_order',
          targetOrderIds,
        )

        // 6. Comissões vinculadas às OS do período (por order_number)
        deletedCounts['commission_records'] = deleteByFieldInList(
          'commission_records',
          'order_number',
          targetOrderNumbers,
        )

        // 7. Apagar as ordens de serviço do período
        let ordersDeleted = 0
        for (let i = 0; i < targetOrders.length; i++) {
          try {
            $app.delete(targetOrders[i])
            ordersDeleted++
          } catch (delErr) {
            console.log(`[ZERAR_DADOS] ERRO AO APAGAR OS ${targetOrders[i].id}:`, delErr)
          }
        }
        deletedCounts['service_orders'] = ordersDeleted

        console.log(
          `[ZERAR_DADOS] ORDENS DE SERVIÇO ZERADAS NO PERÍODO ${displayPeriodStr} PELO ADMIN:`,
          callerEmail,
          JSON.stringify(deletedCounts),
        )

        return e.json(200, {
          success: true,
          target: 'ordens_servico',
          targetLabel: 'ORDENS DE SERVIÇO E VÍNCULOS',
          mode: 'periodo',
          periodLabel: displayPeriodStr,
          startDate: rawStartDate,
          endDate: rawEndDate,
          deletedCounts: deletedCounts,
          message: `ORDENS DE SERVIÇO E VÍNCULOS REGISTRADOS NO PERÍODO DE ${displayPeriodStr} FORAM APAGADOS COM SUCESSO.`,
        })
      }
    } else if (target === 'propostas') {
      // =========================================================================
      // 3. ZERAR PROPOSTAS
      // =========================================================================
      if (mode === 'tudo') {
        deletedCounts['proposal_history'] = truncateFullCollection('proposal_history')
        deletedCounts['notifications'] = deleteByFilter('notifications', "service_proposal != ''")

        // Desvincular ref_proposal_number de ordens de serviço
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
          console.log(
            '[ZERAR_DADOS] AVISO AO DESVINCULAR REF_PROPOSAL_NUMBER DE ORDENS:',
            ordRefErr,
          )
        }

        deletedCounts['service_proposals'] = truncateFullCollection('service_proposals')

        console.log(
          '[ZERAR_DADOS] PROPOSTAS ZERADAS (TUDO) COM SUCESSO PELO ADMIN:',
          callerEmail,
          JSON.stringify(deletedCounts),
        )

        return e.json(200, {
          success: true,
          target: 'propostas',
          targetLabel: 'PROPOSTAS DE SERVIÇO E VÍNCULOS',
          mode: 'tudo',
          periodLabel: null,
          deletedCounts: deletedCounts,
          message:
            'TODAS AS PROPOSTAS DE SERVIÇO E REGISTROS VINCULADOS FORAM APAGADOS COM SUCESSO.',
        })
      } else {
        // MODO PERÍODO: propostas de serviço do intervalo
        // Campo de data da proposta: issue_date com fallback para created
        const propFilter = `(issue_date >= '${periodStartUtc}' && issue_date <= '${periodEndUtc}') || ((issue_date = '' || issue_date = null) && created >= '${periodStartUtc}' && created <= '${periodEndUtc}')`
        const targetProps = fetchAllByFilter('service_proposals', propFilter)
        const targetPropIds = targetProps.map((p) => p.id)
        const targetPropNumbers = targetProps
          .map((p) => toSafeStr(p.getString('number')).trim())
          .filter((n) => n.length > 0)

        if (targetPropIds.length === 0) {
          return e.json(200, {
            success: true,
            target: 'propostas',
            targetLabel: 'PROPOSTAS DE SERVIÇO E VÍNCULOS',
            mode: 'periodo',
            periodLabel: displayPeriodStr,
            startDate: rawStartDate,
            endDate: rawEndDate,
            deletedCounts: {
              service_proposals: 0,
              proposal_history: 0,
              notifications: 0,
            },
            message: `NENHUMA PROPOSTA DE SERVIÇO ENCONTRADA NO PERÍODO DE ${displayPeriodStr}. NENHUM REGISTRO FOI APAGADO.`,
          })
        }

        // 1. Histórico das propostas do período
        deletedCounts['proposal_history'] = deleteByFieldInList(
          'proposal_history',
          'proposal_id',
          targetPropIds,
        )

        // 2. Notificações vinculadas às propostas do período
        deletedCounts['notifications'] = deleteByFieldInList(
          'notifications',
          'service_proposal',
          targetPropIds,
        )

        // 3. Desvincular ref_proposal_number de ordens de serviço caso apontem para as propostas do período
        try {
          if (targetPropNumbers.length > 0) {
            const chunkSize = 30
            for (let i = 0; i < targetPropNumbers.length; i += chunkSize) {
              const slice = targetPropNumbers.slice(i, i + chunkSize)
              const refCond = slice.map((num) => `ref_proposal_number = '${num}'`).join(' || ')
              const linkedOrders = $app.findRecordsByFilter('service_orders', refCond, '', 200, 0)
              for (let o = 0; o < linkedOrders.length; o++) {
                linkedOrders[o].set('ref_proposal_number', '')
                $app.save(linkedOrders[o])
              }
            }
          }
        } catch (ordRefErr) {
          console.log(
            '[ZERAR_DADOS] AVISO AO DESVINCULAR REF_PROPOSAL_NUMBER NO PERÍODO:',
            ordRefErr,
          )
        }

        // 4. Apagar as propostas de serviço do período
        let propsDeleted = 0
        for (let i = 0; i < targetProps.length; i++) {
          try {
            $app.delete(targetProps[i])
            propsDeleted++
          } catch (delErr) {
            console.log(`[ZERAR_DADOS] ERRO AO APAGAR PROPOSTA ${targetProps[i].id}:`, delErr)
          }
        }
        deletedCounts['service_proposals'] = propsDeleted

        console.log(
          `[ZERAR_DADOS] PROPOSTAS ZERADAS NO PERÍODO ${displayPeriodStr} PELO ADMIN:`,
          callerEmail,
          JSON.stringify(deletedCounts),
        )

        return e.json(200, {
          success: true,
          target: 'propostas',
          targetLabel: 'PROPOSTAS DE SERVIÇO E VÍNCULOS',
          mode: 'periodo',
          periodLabel: displayPeriodStr,
          startDate: rawStartDate,
          endDate: rawEndDate,
          deletedCounts: deletedCounts,
          message: `PROPOSTAS DE SERVIÇO E VÍNCULOS REGISTRADOS NO PERÍODO DE ${displayPeriodStr} FORAM APAGADOS COM SUCESSO.`,
        })
      }
    } else if (target === 'transferencias_materiais' || target === 'transferencia_materiais') {
      // =========================================================================
      // 4. ZERAR TRANSFERÊNCIAS DE MATERIAIS
      // =========================================================================
      if (mode === 'tudo') {
        deletedCounts['material_transfer_items'] = truncateFullCollection('material_transfer_items')
        deletedCounts['material_transfers'] = truncateFullCollection('material_transfers')

        console.log(
          '[ZERAR_DADOS] TRANSFERÊNCIAS DE MATERIAIS ZERADAS (TUDO) COM SUCESSO PELO ADMIN:',
          callerEmail,
          JSON.stringify(deletedCounts),
        )

        return e.json(200, {
          success: true,
          target: 'transferencias_materiais',
          targetLabel: 'TRANSFERÊNCIAS DE MATERIAIS E ITENS',
          mode: 'tudo',
          periodLabel: null,
          deletedCounts: deletedCounts,
          message:
            'TODAS AS TRANSFERÊNCIAS DE MATERIAIS E ITENS VINCULADOS FORAM APAGADOS COM SUCESSO.',
        })
      } else {
        // MODO PERÍODO: transferências solicitadas/criadas no período
        const transferFilter = `(data_solicitacao >= '${periodStartUtc}' && data_solicitacao <= '${periodEndUtc}') || ((data_solicitacao = '' || data_solicitacao = null) && created >= '${periodStartUtc}' && created <= '${periodEndUtc}')`
        const targetTransfers = fetchAllByFilter('material_transfers', transferFilter)
        const targetTransferIds = targetTransfers.map((t) => t.id)

        if (targetTransferIds.length === 0) {
          return e.json(200, {
            success: true,
            target: 'transferencias_materiais',
            targetLabel: 'TRANSFERÊNCIAS DE MATERIAIS E ITENS',
            mode: 'periodo',
            periodLabel: displayPeriodStr,
            startDate: rawStartDate,
            endDate: rawEndDate,
            deletedCounts: {
              material_transfers: 0,
              material_transfer_items: 0,
            },
            message: `NENHUMA TRANSFERÊNCIA DE MATERIAIS ENCONTRADA NO PERÍODO DE ${displayPeriodStr}. NENHUM REGISTRO FOI APAGADO.`,
          })
        }

        // 1. Apagar itens vinculados às transferências do período (em cascata)
        deletedCounts['material_transfer_items'] = deleteByFieldInList(
          'material_transfer_items',
          'transfer',
          targetTransferIds,
        )

        // 2. Apagar as transferências de materiais do período
        let transfersDeleted = 0
        for (let i = 0; i < targetTransfers.length; i++) {
          try {
            $app.delete(targetTransfers[i])
            transfersDeleted++
          } catch (delErr) {
            console.log(
              `[ZERAR_DADOS] ERRO AO APAGAR TRANSFERÊNCIA ${targetTransfers[i].id}:`,
              delErr,
            )
          }
        }
        deletedCounts['material_transfers'] = transfersDeleted

        console.log(
          `[ZERAR_DADOS] TRANSFERÊNCIAS DE MATERIAIS ZERADAS NO PERÍODO ${displayPeriodStr} PELO ADMIN:`,
          callerEmail,
          JSON.stringify(deletedCounts),
        )

        return e.json(200, {
          success: true,
          target: 'transferencias_materiais',
          targetLabel: 'TRANSFERÊNCIAS DE MATERIAIS E ITENS',
          mode: 'periodo',
          periodLabel: displayPeriodStr,
          startDate: rawStartDate,
          endDate: rawEndDate,
          deletedCounts: deletedCounts,
          message: `TRANSFERÊNCIAS DE MATERIAIS E ITENS VINCULADOS REGISTRADOS NO PERÍODO DE ${displayPeriodStr} FORAM APAGADOS COM SUCESSO.`,
        })
      }
    } else if (target === 'sistema_completo') {
      // =========================================================================
      // 5. ZERAR SISTEMA COMPLETO (PRIMEIRO USO) — apaga TODA a movimentação
      //    e dados de teste de uma vez; preserva usuários, permissões,
      //    cadastros e dados da empresa. Confirmação exclusiva: "ZERAR".
      //    Ordem: vínculos/children primeiro, entidades principais por último.
      // =========================================================================
      const SYSTEM_WIDE_COLLECTIONS = [
        'notifications',
        'webdesk_tickets',
        'webdesk_replies',
        'crm_leads',
        'crm_atividades',
        'crm_pos_venda',
        'suggestions',
        'system_changes',
        'agenda_events',
        'material_transfer_items',
        'material_transfers',
        'chapas_consumos',
        'chapas_estoque',
        'compras',
        'maintenance_records',
        'time_tracking',
        'payroll_records',
        'overtime_requests',
        'commission_records',
        'collaborator_documents',
        'credit_analysis_history',
        'client_notes',
        'billing_release_history',
        'login_failed_attempts',
        'finance_history',
        'finance_entries',
        'proposal_history',
        'service_proposals',
        'order_history',
        'production_allocations',
        'service_orders',
      ]

      const warnings = []
      let totalDeleted = 0

      for (let i = 0; i < SYSTEM_WIDE_COLLECTIONS.length; i++) {
        const colName = SYSTEM_WIDE_COLLECTIONS[i]
        try {
          const col = $app.findCollectionByNameOrId(colName)
          if (!col) {
            warnings.push(colName + ': COLECAO NAO ENCONTRADA (IGNORADA)')
            deletedCounts[colName] = 0
            continue
          }
          const count = Number($app.countRecords(colName)) || 0
          if (count > 0) {
            $app.truncateCollection(col)
            deletedCounts[colName] = count
            totalDeleted += count
          } else {
            deletedCounts[colName] = 0
          }
        } catch (colErr) {
          const msg = toSafeStr(colErr && colErr.message ? colErr.message : colErr).toUpperCase()
          console.log(`[ZERAR_DADOS] AVISO NA COLEÇÃO ${colName}:`, msg)
          warnings.push(colName + ': ' + msg)
        }
      }

      console.log(
        '[ZERAR_DADOS] SISTEMA COMPLETO ZERADO (PRIMEIRO USO) PELO ADMIN:',
        callerEmail,
        JSON.stringify(deletedCounts),
      )

      return e.json(200, {
        success: true,
        target: 'sistema_completo',
        targetLabel: 'SISTEMA COMPLETO (PRIMEIRO USO)',
        mode: 'tudo',
        periodLabel: null,
        deletedCounts: deletedCounts,
        warnings: warnings,
        message: `ZERAGEM COMPLETA CONCLUÍDA: ${totalDeleted} REGISTROS DE MOVIMENTAÇÃO FORAM APAGADOS. USUÁRIOS, PERMISSÕES, CADASTROS E DADOS DA EMPRESA PERMANECEM INTACTOS.`,
      })
    } else {
      return e.json(400, {
        success: false,
        message:
          'ALVO DE ZERAGEM INVÁLIDO. ESCOLHA ENTRE "CLIENTES", "ORDENS_SERVICO", "PROPOSTAS", "TRANSFERENCIAS_MATERIAIS" OU "SISTEMA_COMPLETO".',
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
