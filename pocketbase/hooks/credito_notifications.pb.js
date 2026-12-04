/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.618 — Notificação no sino para o DEPARTAMENTO FINANCEIRO quando uma
 * ANÁLISE DE CRÉDITO é solicitada (status 'enviado_analise' no clients —
 * "SOLICITADA" na tela de Análise de Crédito).
 *
 * Espelho do padrão do aviso de manutenção (manutencao_notifications.pb.js):
 * - Dispara em onCreate e onUpdate do clients quando credit_status entra em
 *   'enviado_analise' (transição real — não re-notifica em edições comuns).
 * - Cria uma notificação para CADA usuário não bloqueado cujo colaborador
 *   (sellers via user_account/email) pertença ao departamento FINANCEIRO.
 *   Papel canônico: sellers.role via user_account/email + bypass de admin fixo
 *   (marcostraca@icloud.com) — mesmo critério do NotificationBell/accessControl.
 * - Exceção: o próprio solicitante não recebe (mesma regra da manutenção).
 * - type='credit_analysis_requested' (já presente no select 'type' de
 *   notifications desde a migração 0036 — nenhuma migração nova de select).
 * - Sem som novo no frontend: o aviso é apenas visual, link para
 *   /financeiro/analise-credito.
 *
 * Toda a lógica vive DENTRO dos callbacks: a VM do PocketBase executa callbacks
 * em um pool separado — declarações de nível superior não são acessíveis lá.
 */

onRecordCreate((e) => {
  try {
    const record = e.record
    const creditStatus = String(record.get('credit_status') || '')
    if (creditStatus.toUpperCase() !== 'ENVIADO_ANALISE') {
      e.next()
      return
    }

    const clientId = String(record.get('id') || '')
    const clientName = String(record.get('name') || 'CLIENTE NÃO INFORMADO').toUpperCase()
    const clientPhone = String(record.get('phone') || record.get('whatsapp') || 'S/N')
    const solicitanteNome = String(
      record.get('credit_requested_by_name') || record.get('release_responsible') || '',
    )
    const solicitanteUsuarioId = String(record.get('credit_requested_by_user') || '')
    const propostaNumero = String(record.get('credit_proposal_number') || '')

    const titulo = 'NOVA SOLICITAÇÃO DE ANÁLISE DE CRÉDITO'
    let msg = 'CLIENTE ' + clientName + ' (TEL: ' + clientPhone.toUpperCase() + ')'
    if (propostaNumero) msg += ' PROPOSTA: ' + propostaNumero.toUpperCase() + '.'
    if (solicitanteNome) msg += ' SOLICITADO POR ' + solicitanteNome.toUpperCase() + '.'

    const metadata = {
      kind: 'credit_analysis_request',
      client_id: clientId,
      client_name: clientName,
      credit_status: creditStatus,
      proposal_number: propostaNumero,
      solicitante_nome: solicitanteNome,
    }

    // Mapa department.id -> nome, para resolver o vínculo colaborador→departamento
    const deptNameById = new Map()
    try {
      const depts = $app.findAllRecords('departments')
      for (const d of depts) {
        deptNameById.set(
          String(d.get('id') || ''),
          String(d.get('name') || '')
            .trim()
            .toUpperCase(),
        )
      }
    } catch (errDept) {
      console.log('[CREDITO_NOTIFY] erro ao carregar departamentos:', errDept)
    }

    const notifCol = $app.findCollectionByNameOrId('notifications')

    // Consulta única e filtrada: somente candidatos do financeiro (admin fixo,
    // heurística de e-mail e vendedores com cargo/departamento FINANCEIRO) —
    // sem carregar nem iterar todos os usuários.
    const partesFiltro = [
      "email = 'marcostraca@icloud.com'",
      "email ~ 'financeiro'",
      "email ~ 'admin'",
    ]
    try {
      const vendedoresFin = $app.findRecordsByFilter(
        'sellers',
        "role ~ 'FINANCEIRO' || department.name ~ 'FINANCEIRO'",
        '',
        1000,
        0,
      )
      for (const s of vendedoresFin) {
        const vendedorUid = String(s.get('user_account') || '')
        if (vendedorUid) partesFiltro.push("id = '" + vendedorUid + "'")
        const vendedorEmail = String(s.get('email') || '')
          .trim()
          .toLowerCase()
        if (vendedorEmail) partesFiltro.push("email = '" + vendedorEmail + "'")
      }
    } catch (errSellers) {
      console.log('[CREDITO_NOTIFY] erro ao buscar vendedores do financeiro:', errSellers)
    }

    let candidatos = []
    try {
      candidatos = $app.findRecordsByFilter('users', partesFiltro.join(' || '), '', 1000, 0)
    } catch (errUsers) {
      console.log('[CREDITO_NOTIFY] erro na consulta filtrada de usuários:', errUsers)
    }
    for (const u of candidatos) {
      try {
        const userId = String(u.get('id') || '')
        if (!userId) continue
        if (userId === solicitanteUsuarioId) continue // o solicitante não recebe
        if (String(u.get('is_blocked') || '') === 'true') continue

        // Papel canônico e departamento: sellers via user_account/email
        const email = String(u.get('email') || '')
          .trim()
          .toLowerCase()
        let deptName = ''
        let role = ''
        try {
          const sellers = $app.findRecordsByFilter(
            'sellers',
            'user_account = {:uid} || email = {:email}',
            '',
            1,
            0,
            { uid: userId, email: email },
          )
          if (sellers.length > 0) {
            role = String(sellers[0].get('role') || '')
              .trim()
              .toUpperCase()
            const deptId = String(sellers[0].get('department') || '').trim()
            if (deptId) deptName = deptNameById.get(deptId) || ''
          }
        } catch (_) {}

        // Destino: somente departamento FINANCEIRO; admin fixo (bypass) também recebe
        const isAdminFixo = email === 'marcostraca@icloud.com'
        const isFinanceiro =
          isAdminFixo ||
          deptName.includes('FINANCEIRO') ||
          role === 'FINANCEIRO' ||
          (!role && (email.includes('financeiro') || email.includes('admin')))

        if (!isFinanceiro) continue

        const notif = new Record(notifCol)
        notif.set('title', titulo)
        notif.set('message', msg)
        notif.set('type', 'credit_analysis_requested')
        notif.set('link', '/financeiro/analise-credito?client=' + clientId)
        notif.set('read', false)
        notif.set('metadata', metadata)
        notif.set('target_user', userId)
        $app.save(notif)
      } catch (errUser) {
        console.log('[CREDITO_NOTIFY] erro ao notificar usuário:', errUser)
      }
    }
  } catch (err) {
    console.log('[CREDITO_NOTIFY] erro no onCreate:', err)
  }
  e.next()
}, 'clients')

onRecordUpdate((e) => {
  try {
    const prevStatus = String(e.record.original().get('credit_status') || '')
    const nextStatus = String(e.record.get('credit_status') || '')
    if (
      nextStatus.toUpperCase() === 'ENVIADO_ANALISE' &&
      prevStatus.toUpperCase() !== 'ENVIADO_ANALISE'
    ) {
      const record = e.record
      const clientId = String(record.get('id') || '')
      const clientName = String(record.get('name') || 'CLIENTE NÃO INFORMADO').toUpperCase()
      const clientPhone = String(record.get('phone') || record.get('whatsapp') || 'S/N')
      const solicitanteNome = String(
        record.get('credit_requested_by_name') || record.get('release_responsible') || '',
      )
      const solicitanteUsuarioId = String(record.get('credit_requested_by_user') || '')
      const propostaNumero = String(record.get('credit_proposal_number') || '')

      const titulo = 'NOVA SOLICITAÇÃO DE ANÁLISE DE CRÉDITO'
      let msg = 'CLIENTE ' + clientName + ' (TEL: ' + clientPhone.toUpperCase() + ')'
      if (propostaNumero) msg += ' PROPOSTA: ' + propostaNumero.toUpperCase() + '.'
      if (solicitanteNome) msg += ' SOLICITADO POR ' + solicitanteNome.toUpperCase() + '.'

      const metadata = {
        kind: 'credit_analysis_request',
        client_id: clientId,
        client_name: clientName,
        credit_status: nextStatus,
        proposal_number: propostaNumero,
        solicitante_nome: solicitanteNome,
      }

      const deptNameById = new Map()
      try {
        const depts = $app.findAllRecords('departments')
        for (const d of depts) {
          deptNameById.set(
            String(d.get('id') || ''),
            String(d.get('name') || '')
              .trim()
              .toUpperCase(),
          )
        }
      } catch (errDept) {
        console.log('[CREDITO_NOTIFY] erro ao carregar departamentos:', errDept)
      }

      const notifCol = $app.findCollectionByNameOrId('notifications')

      // Consulta única e filtrada: somente candidatos do financeiro (admin fixo,
      // heurística de e-mail e vendedores com cargo/departamento FINANCEIRO) —
      // sem carregar nem iterar todos os usuários.
      const partesFiltro = [
        "email = 'marcostraca@icloud.com'",
        "email ~ 'financeiro'",
        "email ~ 'admin'",
      ]
      try {
        const vendedoresFin = $app.findRecordsByFilter(
          'sellers',
          "role ~ 'FINANCEIRO' || department.name ~ 'FINANCEIRO'",
          '',
          1000,
          0,
        )
        for (const s of vendedoresFin) {
          const vendedorUid = String(s.get('user_account') || '')
          if (vendedorUid) partesFiltro.push("id = '" + vendedorUid + "'")
          const vendedorEmail = String(s.get('email') || '')
            .trim()
            .toLowerCase()
          if (vendedorEmail) partesFiltro.push("email = '" + vendedorEmail + "'")
        }
      } catch (errSellers) {
        console.log('[CREDITO_NOTIFY] erro ao buscar vendedores do financeiro:', errSellers)
      }

      let candidatos = []
      try {
        candidatos = $app.findRecordsByFilter('users', partesFiltro.join(' || '), '', 1000, 0)
      } catch (errUsers) {
        console.log('[CREDITO_NOTIFY] erro na consulta filtrada de usuários:', errUsers)
      }
      for (const u of candidatos) {
        try {
          const userId = String(u.get('id') || '')
          if (!userId) continue
          if (userId === solicitanteUsuarioId) continue
          if (String(u.get('is_blocked') || '') === 'true') continue

          const email = String(u.get('email') || '')
            .trim()
            .toLowerCase()
          let deptName = ''
          let role = ''
          try {
            const sellers = $app.findRecordsByFilter(
              'sellers',
              'user_account = {:uid} || email = {:email}',
              '',
              1,
              0,
              { uid: userId, email: email },
            )
            if (sellers.length > 0) {
              role = String(sellers[0].get('role') || '')
                .trim()
                .toUpperCase()
              const deptId = String(sellers[0].get('department') || '').trim()
              if (deptId) deptName = deptNameById.get(deptId) || ''
            }
          } catch (_) {}

          const isAdminFixo = email === 'marcostraca@icloud.com'
          const isFinanceiro =
            isAdminFixo ||
            deptName.includes('FINANCEIRO') ||
            role === 'FINANCEIRO' ||
            (!role && (email.includes('financeiro') || email.includes('admin')))

          if (!isFinanceiro) continue

          const notif = new Record(notifCol)
          notif.set('title', titulo)
          notif.set('message', msg)
          notif.set('type', 'credit_analysis_requested')
          notif.set('link', '/financeiro/analise-credito?client=' + clientId)
          notif.set('read', false)
          notif.set('metadata', metadata)
          notif.set('target_user', userId)
          $app.save(notif)
        } catch (errUser) {
          console.log('[CREDITO_NOTIFY] erro ao notificar usuário:', errUser)
        }
      }
    }
  } catch (err) {
    console.log('[CREDITO_NOTIFY] erro no onUpdate:', err)
  }
  e.next()
}, 'clients')
