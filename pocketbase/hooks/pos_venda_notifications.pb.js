/// <reference path="../pb_data/types.d.ts" />
/**
 * Pós-venda MRT Busmar (regra do criador 0.0.1154) — notificação com
 * destinatário ÚNICO = criador/responsável pelo registro (crm_pos_venda);
 * quem executou a ação não recebe (anti-auto-notificação). NENHUM broadcast
 * para departamento/cargo nem lista de usuários.
 *
 * Destinatário: campo direto `responsavel` (relation → users); sem vínculo,
 * resolve via sellers por `responsavel_nome` → user_account (ou e-mail →
 * users), em consulta FILTRADA — nunca carregar tudo e filtrar em loop.
 *
 * Toda a lógica vive DENTRO dos callbacks: a VM do PocketBase executa callbacks
 * em um pool separado — declarações de nível superior não são acessíveis lá.
 */

onRecordCreate((e) => {
  try {
    const record = e.record
    const crmId = String(record.get('id') || '')
    const responsavelId = String(record.get('responsavel') || '').trim()
    const responsavelNome = String(record.get('responsavel_nome') || '').trim()

    // Ator (quem executou a ação) — não recebe a própria notificação
    let actorId = ''
    try {
      const auth = e.requestInfo().auth
      if (auth && auth.get) actorId = String(auth.get('id') || '')
    } catch (errAuth) {
      /* sem token — segue vazio */
    }

    // REGRA DO CRIADOR: destinatário ÚNICO = criador do registro — campo direto
    // `responsavel` quando existir; senão sellers por nome → user_account
    // (ou e-mail → users), em consulta FILTRADA.
    let creatorUserId = responsavelId
    if (!creatorUserId && responsavelNome) {
      try {
        const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
          nm: responsavelNome.toLowerCase(),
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
        console.log('[POS_VENDA_NOTIFY] erro ao resolver criador via sellers:', errSeller)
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

    const tipo = String(record.get('tipo') || '').toUpperCase()
    const status = String(record.get('status') || '').toUpperCase()
    const clienteRel = String(record.get('client') || '').trim()
    let clienteNome = ''
    if (clienteRel) {
      try {
        const cli = $app.findRecordById('clients', clienteRel)
        if (cli) clienteNome = String(cli.get('name') || '').toUpperCase()
      } catch (_) {}
    }

    const notifCol = $app.findCollectionByNameOrId('notifications')
    const notif = new Record(notifCol)
    notif.set('title', 'NOVO REGISTRO DE PÓS-VENDA')
    notif.set(
      'message',
      'PÓS-VENDA (' +
        (tipo || 'CONTATO') +
        ') PARA ' +
        (clienteNome || 'CLIENTE') +
        (responsavelNome ? ' POR ' + responsavelNome.toUpperCase() : '') +
        ' — STATUS: ' +
        (status || 'PENDENTE'),
    )
    notif.set('type', 'pos_sale')
    notif.set('link', '/crm/pos-venda')
    notif.set('read', false)
    notif.set('metadata', {
      kind: 'pos_venda_created',
      pos_venda_id: crmId,
      client_name: clienteNome,
      tipo: tipo,
      status: status,
      responsavel_nome: responsavelNome,
    })
    notif.set('target_user', creatorUserId)
    $app.save(notif)
  } catch (err) {
    console.log('[POS_VENDA_NOTIFY] erro no onCreate:', err)
  }
  e.next()
}, 'crm_pos_venda')

onRecordUpdate((e) => {
  try {
    const record = e.record
    const original = record.original()
    const prevStatus = String(original.get('status') || '')
    const nextStatus = String(record.get('status') || '')
    if (!nextStatus || nextStatus === prevStatus) {
      e.next()
      return
    }

    const crmId = String(record.get('id') || '')
    const responsavelId = String(record.get('responsavel') || '').trim()
    const responsavelNome = String(record.get('responsavel_nome') || '').trim()

    // Ator (quem executou a ação) — não recebe a própria notificação
    let actorId = ''
    try {
      const auth = e.requestInfo().auth
      if (auth && auth.get) actorId = String(auth.get('id') || '')
    } catch (errAuth) {
      /* sem token — segue vazio */
    }

    // REGRA DO CRIADOR: destinatário ÚNICO = criador do registro
    let creatorUserId = responsavelId
    if (!creatorUserId && responsavelNome) {
      try {
        const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
          nm: responsavelNome.toLowerCase(),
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
        console.log('[POS_VENDA_NOTIFY] erro ao resolver criador via sellers:', errSeller)
      }
    }

    if (!creatorUserId) {
      e.next()
      return
    }
    if (actorId && creatorUserId === actorId) {
      e.next()
      return // anti-auto-notificação
    }

    const tipo = String(record.get('tipo') || '').toUpperCase()
    const clienteRel = String(record.get('client') || '').trim()
    let clienteNome = ''
    if (clienteRel) {
      try {
        const cli = $app.findRecordById('clients', clienteRel)
        if (cli) clienteNome = String(cli.get('name') || '').toUpperCase()
      } catch (_) {}
    }

    const notifCol = $app.findCollectionByNameOrId('notifications')
    const notif = new Record(notifCol)
    notif.set('title', 'PÓS-VENDA ALTERADO')
    notif.set(
      'message',
      'PÓS-VENDA (' +
        (tipo || 'CONTATO') +
        ') DE ' +
        (clienteNome || 'CLIENTE') +
        ' ALTERADO — STATUS: ' +
        (nextStatus || '—').toUpperCase() +
        (responsavelNome ? ' (RESPONSÁVEL: ' + responsavelNome.toUpperCase() + ')' : ''),
    )
    notif.set('type', 'pos_sale')
    notif.set('link', '/crm/pos-venda')
    notif.set('read', false)
    notif.set('metadata', {
      kind: 'pos_venda_updated',
      pos_venda_id: crmId,
      client_name: clienteNome,
      status: nextStatus,
      responsavel_nome: responsavelNome,
    })
    notif.set('target_user', creatorUserId)
    $app.save(notif)
  } catch (err) {
    console.log('[POS_VENDA_NOTIFY] erro no onUpdate:', err)
  }
  e.next()
}, 'crm_pos_venda')
