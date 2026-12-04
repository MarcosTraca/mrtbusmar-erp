/// <reference path="../pb_data/types.d.ts" />
/**
 * Solicitação de análise de crédito MRT Busmar (regra do criador 0.0.1154) —
 * notificação com destinatário ÚNICO = criador da solicitação (clients);
 * quem executou a ação não recebe (anti-auto-notificação). NENHUM broadcast
 * para o departamento financeiro nem lista de usuários.
 *
 * Destinatário: campo direto `credit_requested_by_user` (relation → users);
 * sem vínculo, resolve via sellers por `credit_requested_by_name` (ou
 * `release_responsible`) → user_account (ou e-mail → users), em consulta
 * FILTRADA — nunca carregar tudo e filtrar em loop.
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

    // Ator (quem executou a ação) — não recebe a própria notificação
    let actorId = ''
    try {
      const auth = e.requestInfo().auth
      if (auth && auth.get) actorId = String(auth.get('id') || '')
    } catch (errAuth) {
      /* sem token — segue vazio */
    }

    // REGRA DO CRIADOR: destinatário ÚNICO = criador da solicitação — campo
    // direto credit_requested_by_user; senão sellers por nome → user_account
    // (ou e-mail → users), em consulta FILTRADA.
    let creatorUserId = String(record.get('credit_requested_by_user') || '').trim()
    const solicitanteNome = String(
      record.get('credit_requested_by_name') || record.get('release_responsible') || '',
    ).trim()
    if (!creatorUserId && solicitanteNome) {
      try {
        const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
          nm: solicitanteNome.toLowerCase(),
        })
        if (sellers.length > 0) {
          creatorUserId = String(sellers[0].get('user_account') || '').trim()
          if (!creatorUserId) {
            const sellerEmail = String(sellers[0].get('email') || '')
              .trim()
              .toLowerCase()
            if (sellerEmail) {
              try {
                const users = $app.findRecordsByFilter('users', "email = '{:em}'", '', 1, 0, {
                  em: sellerEmail,
                })
                if (users.length > 0) creatorUserId = String(users[0].get('id') || '')
              } catch (_) {}
            }
          }
        }
      } catch (errSeller) {
        console.log('[CREDITO_NOTIFY] erro ao resolver criador via sellers:', errSeller)
      }
    }

    if (!creatorUserId) {
      e.next()
      return // sem criador identificável: ninguém é notificado
    }
    if (actorId && creatorUserId === actorId) {
      e.next()
      return // anti-auto-notificação
    }

    const clientId = String(record.get('id') || '')
    const clientName = String(record.get('name') || 'CLIENTE NÃO INFORMADO').toUpperCase()
    const clientPhone = String(record.get('phone') || record.get('whatsapp') || 'S/N')
    const propostaNumero = String(record.get('credit_proposal_number') || '')

    const titulo = 'NOVA SOLICITAÇÃO DE ANÁLISE DE CRÉDITO'
    let msg = 'CLIENTE ' + clientName + ' (TEL: ' + clientPhone.toUpperCase() + ')'
    if (propostaNumero) msg += ' PROPOSTA: ' + propostaNumero.toUpperCase() + '.'
    if (solicitanteNome) msg += ' SOLICITADO POR ' + solicitanteNome.toUpperCase() + '.'

    const metadata = {
      kind: 'credit_analysis_request',
      client_id: clientId,
      client_name: clientName,
      credit_status: String(record.get('credit_status') || ''),
      proposal_number: propostaNumero,
      solicitante_nome: solicitanteNome,
    }

    const notifCol = $app.findCollectionByNameOrId('notifications')
    const notif = new Record(notifCol)
    notif.set('title', titulo)
    notif.set('message', msg)
    notif.set('type', 'credit_analysis_requested')
    notif.set('link', '/financeiro/analise-credito?client=' + clientId)
    notif.set('read', false)
    notif.set('metadata', metadata)
    notif.set('target_user', creatorUserId)
    $app.save(notif)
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

      // Ator (quem executou a ação) — não recebe a própria notificação
      let actorId = ''
      try {
        const auth = e.requestInfo().auth
        if (auth && auth.get) actorId = String(auth.get('id') || '')
      } catch (errAuth) {
        /* sem token — segue vazio */
      }

      // REGRA DO CRIADOR: destinatário ÚNICO = criador da solicitação
      let creatorUserId = String(record.get('credit_requested_by_user') || '').trim()
      const solicitanteNome = String(
        record.get('credit_requested_by_name') || record.get('release_responsible') || '',
      ).trim()
      if (!creatorUserId && solicitanteNome) {
        try {
          const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
            nm: solicitanteNome.toLowerCase(),
          })
          if (sellers.length > 0) {
            creatorUserId = String(sellers[0].get('user_account') || '').trim()
            if (!creatorUserId) {
              const sellerEmail = String(sellers[0].get('email') || '')
                .trim()
                .toLowerCase()
              if (sellerEmail) {
                try {
                  const users = $app.findRecordsByFilter('users', "email = '{:em}'", '', 1, 0, {
                    em: sellerEmail,
                  })
                  if (users.length > 0) creatorUserId = String(users[0].get('id') || '')
                } catch (_) {}
              }
            }
          }
        } catch (errSeller) {
          console.log('[CREDITO_NOTIFY] erro ao resolver criador via sellers:', errSeller)
        }
      }

      if (creatorUserId && creatorUserId !== actorId) {
        const clientId = String(record.get('id') || '')
        const clientName = String(record.get('name') || 'CLIENTE NÃO INFORMADO').toUpperCase()
        const clientPhone = String(record.get('phone') || record.get('whatsapp') || 'S/N')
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

        const notifCol = $app.findCollectionByNameOrId('notifications')
        const notif = new Record(notifCol)
        notif.set('title', titulo)
        notif.set('message', msg)
        notif.set('type', 'credit_analysis_requested')
        notif.set('link', '/financeiro/analise-credito?client=' + clientId)
        notif.set('read', false)
        notif.set('metadata', metadata)
        notif.set('target_user', creatorUserId)
        $app.save(notif)
      }
    }
  } catch (err) {
    console.log('[CREDITO_NOTIFY] erro no onUpdate:', err)
  }
  e.next()
}, 'clients')
