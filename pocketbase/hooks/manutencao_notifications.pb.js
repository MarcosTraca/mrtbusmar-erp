/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.617 (regra do criador 0.0.1154) — Notificação no sino para o CRIADOR do
 * chamado no CONTROLE DE MANUTENÇÃO (maintenance_records) — substitui a antiga
 * lista GERENTE/ADMINISTRADOR.
 *
 * - Dispara em onCreate (solicitação de manutenção / qualquer tipo: preventiva,
 *   quebra, corretiva, preditiva) e quando o status entra em SOLICITADA.
 * - REGRA DO CRIADOR: destinatário ÚNICO = criador do registro — campo direto
 *   solicitante_usuario quando existir; senão resolve por sellers:
 *   solicitante_nome → user_account (ou e-mail → users), em consulta FILTRADA
 *   (sem carregar todos os usuários). Quem executou a ação não recebe
 *   (anti-auto-notificação). NENHUM broadcast para departamento/cargo.
 * - type='maintenance_request' (adicionado ao select na migração 1741800093).
 * - Sem som novo no frontend: o aviso é apenas visual (o som de aprovação
 *   permanece exclusivo da proposta).
 *
 * Toda a lógica vive DENTRO dos callbacks: a VM do PocketBase executa callbacks
 * em um pool separado — declarações de nível superior não são acessíveis lá.
 */

onRecordCreate((e) => {
  try {
    const record = e.record
    const status = String(record.get('status') || '')
    if (status.toUpperCase() !== 'SOLICITADA') {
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

    const id = String(record.get('id') || '')
    const assetNome = String(record.get('asset_nome') || '')
    const equipamentoNome = String(record.get('equipamento_nome') || '')
    const tipoManutencao = String(record.get('tipo_manutencao') || '')
    const urgencia = String(record.get('urgencia') || '')
    const unidade = String(record.get('solicitante_unidade') || '')
    const solicitanteNome = String(record.get('solicitante_nome') || '')
    const descricao = String(record.get('descricao_problema') || '')

    // REGRA DO CRIADOR: destinatário ÚNICO = criador do registro (campo direto
    // solicitante_usuario; senão sellers por nome → user_account/email → users)
    let creatorUserId = String(record.get('solicitante_usuario') || '').trim()
    if (!creatorUserId && solicitanteNome) {
      try {
        const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
          nm: solicitanteNome.trim().toLowerCase(),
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
        console.log('[MANUTENCAO_NOTIFY] erro ao resolver criador via sellers:', errSeller)
      }
    }

    if (creatorUserId && creatorUserId !== actorId) {
      const alvo = (equipamentoNome || assetNome || 'EQUIPAMENTO').toUpperCase()
      const titulo = 'NOVO CHAMADO DE MANUTENÇÃO'
      const partes = []
      if (tipoManutencao) partes.push(tipoManutencao)
      if (urgencia) partes.push('URGÊNCIA ' + urgencia)
      if (unidade) partes.push(unidade)
      let msg = 'CHAMADO ABERTO PARA ' + alvo
      if (partes.length) msg += ' (' + partes.join(' · ') + ')'
      if (solicitanteNome) msg += ' POR ' + solicitanteNome.toUpperCase()
      if (descricao) msg += ' — ' + descricao.slice(0, 140)

      const metadata = {
        kind: 'maintenance_request',
        maintenance_id: id,
        asset_nome: assetNome,
        equipamento_nome: equipamentoNome,
        tipo_manutencao: tipoManutencao,
        urgencia: urgencia,
        status: status,
        solicitante_nome: solicitanteNome,
        solicitante_unidade: unidade,
      }

      const notifCol = $app.findCollectionByNameOrId('notifications')
      const notif = new Record(notifCol)
      notif.set('title', titulo)
      notif.set('message', msg)
      notif.set('type', 'maintenance_request')
      notif.set('link', '/manutencao')
      notif.set('read', false)
      notif.set('metadata', metadata)
      notif.set('target_user', creatorUserId)
      $app.save(notif)
    }
  } catch (err) {
    console.log('[MANUTENCAO_NOTIFY] erro no onCreate:', err)
  }
  e.next()
}, 'maintenance_records')

onRecordUpdate((e) => {
  try {
    const prevStatus = String(e.record.original().get('status') || '')
    const nextStatus = String(e.record.get('status') || '')
    if (nextStatus.toUpperCase() === 'SOLICITADA' && prevStatus.toUpperCase() !== 'SOLICITADA') {
      const record = e.record

      // Ator (quem executou a ação) — não recebe a própria notificação
      let actorId = ''
      try {
        const auth = e.requestInfo().auth
        if (auth && auth.get) actorId = String(auth.get('id') || '')
      } catch (errAuth) {
        /* sem token — segue vazio */
      }

      const id = String(record.get('id') || '')
      const assetNome = String(record.get('asset_nome') || '')
      const equipamentoNome = String(record.get('equipamento_nome') || '')
      const tipoManutencao = String(record.get('tipo_manutencao') || '')
      const urgencia = String(record.get('urgencia') || '')
      const unidade = String(record.get('solicitante_unidade') || '')
      const solicitanteNome = String(record.get('solicitante_nome') || '')
      const descricao = String(record.get('descricao_problema') || '')

      // REGRA DO CRIADOR: destinatário ÚNICO = criador do registro (campo direto
      // solicitante_usuario; senão sellers por nome → user_account/email → users)
      let creatorUserId = String(record.get('solicitante_usuario') || '').trim()
      if (!creatorUserId && solicitanteNome) {
        try {
          const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
            nm: solicitanteNome.trim().toLowerCase(),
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
          console.log('[MANUTENCAO_NOTIFY] erro ao resolver criador via sellers:', errSeller)
        }
      }

      if (creatorUserId && creatorUserId !== actorId) {
        const alvo = (equipamentoNome || assetNome || 'EQUIPAMENTO').toUpperCase()
        const titulo = 'NOVO CHAMADO DE MANUTENÇÃO'
        const partes = []
        if (tipoManutencao) partes.push(tipoManutencao)
        if (urgencia) partes.push('URGÊNCIA ' + urgencia)
        if (unidade) partes.push(unidade)
        let msg = 'CHAMADO ABERTO PARA ' + alvo
        if (partes.length) msg += ' (' + partes.join(' · ') + ')'
        if (solicitanteNome) msg += ' POR ' + solicitanteNome.toUpperCase()
        if (descricao) msg += ' — ' + descricao.slice(0, 140)

        const metadata = {
          kind: 'maintenance_request',
          maintenance_id: id,
          asset_nome: assetNome,
          equipamento_nome: equipamentoNome,
          tipo_manutencao: tipoManutencao,
          urgencia: urgencia,
          status: nextStatus,
          solicitante_nome: solicitanteNome,
          solicitante_unidade: unidade,
        }

        const notifCol = $app.findCollectionByNameOrId('notifications')
        const notif = new Record(notifCol)
        notif.set('title', titulo)
        notif.set('message', msg)
        notif.set('type', 'maintenance_request')
        notif.set('link', '/manutencao')
        notif.set('read', false)
        notif.set('metadata', metadata)
        notif.set('target_user', creatorUserId)
        $app.save(notif)
      }
    }
  } catch (err) {
    console.log('[MANUTENCAO_NOTIFY] erro no onUpdate:', err)
  }
  e.next()
}, 'maintenance_records')
