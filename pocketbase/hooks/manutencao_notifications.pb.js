/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.617 — Notificação no sino para GERENTE e ADMINISTRADOR quando um
 * CHAMADO é aberto no CONTROLE DE MANUTENÇÃO (maintenance_records).
 *
 * - Dispara em onCreate (solicitação de manutenção / qualquer tipo: preventiva,
 *   quebra, corretiva, preditiva) e quando o status entra em SOLICITADA.
 * - Cria uma notificação para CADA usuário (exceto o solicitante) cujo perfil
 *   canônico seja GERENTE ou ADMINISTRADOR (sellers.role via user_account/email
 *   + bypass de admin fixo — mesmo critério do NotificationBell / accessControl).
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

    const id = String(record.get('id') || '')
    const assetNome = String(record.get('asset_nome') || '')
    const equipamentoNome = String(record.get('equipamento_nome') || '')
    const tipoManutencao = String(record.get('tipo_manutencao') || '')
    const urgencia = String(record.get('urgencia') || '')
    const unidade = String(record.get('solicitante_unidade') || '')
    const solicitanteNome = String(record.get('solicitante_nome') || '')
    const descricao = String(record.get('descricao_problema') || '')
    const solicitanteUsuarioId = String(record.get('solicitante_usuario') || '')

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
    const usuarios = $app.findAllRecords('users')
    for (const u of usuarios) {
      try {
        const userId = String(u.get('id') || '')
        if (!userId) continue
        if (userId === solicitanteUsuarioId) continue // quem abriu o chamado não recebe
        if (String(u.get('is_blocked') || '') === 'true') continue

        // Papel canônico: sellers.role via user_account/email + bypass admin fixo
        const email = String(u.get('email') || '')
          .trim()
          .toLowerCase()
        let isGerenteOuAdmin = email === 'marcostraca@icloud.com'
        if (!isGerenteOuAdmin) {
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
            }
          } catch (_) {}
          if (!role) {
            if (
              email.includes('gerente') ||
              email.includes('financeiro') ||
              email.includes('admin')
            ) {
              isGerenteOuAdmin = true
            }
          } else if (role === 'GERENTE' || role === 'ADMINISTRADOR' || role === 'ADMIN') {
            isGerenteOuAdmin = true
          }
        }

        if (!isGerenteOuAdmin) continue

        const notif = new Record(notifCol)
        notif.set('title', titulo)
        notif.set('message', msg)
        notif.set('type', 'maintenance_request')
        notif.set('link', '/manutencao')
        notif.set('read', false)
        notif.set('metadata', metadata)
        notif.set('target_user', userId)
        $app.save(notif)
      } catch (errUser) {
        console.log('[MANUTENCAO_NOTIFY] erro ao notificar usuário:', errUser)
      }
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
      const id = String(record.get('id') || '')
      const assetNome = String(record.get('asset_nome') || '')
      const equipamentoNome = String(record.get('equipamento_nome') || '')
      const tipoManutencao = String(record.get('tipo_manutencao') || '')
      const urgencia = String(record.get('urgencia') || '')
      const unidade = String(record.get('solicitante_unidade') || '')
      const solicitanteNome = String(record.get('solicitante_nome') || '')
      const descricao = String(record.get('descricao_problema') || '')
      const solicitanteUsuarioId = String(record.get('solicitante_usuario') || '')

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
      const usuarios = $app.findAllRecords('users')
      for (const u of usuarios) {
        try {
          const userId = String(u.get('id') || '')
          if (!userId) continue
          if (userId === solicitanteUsuarioId) continue // quem abriu o chamado não recebe
          if (String(u.get('is_blocked') || '') === 'true') continue

          const email = String(u.get('email') || '')
            .trim()
            .toLowerCase()
          let isGerenteOuAdmin = email === 'marcostraca@icloud.com'
          if (!isGerenteOuAdmin) {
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
              }
            } catch (_) {}
            if (!role) {
              if (
                email.includes('gerente') ||
                email.includes('financeiro') ||
                email.includes('admin')
              ) {
                isGerenteOuAdmin = true
              }
            } else if (role === 'GERENTE' || role === 'ADMINISTRADOR' || role === 'ADMIN') {
              isGerenteOuAdmin = true
            }
          }

          if (!isGerenteOuAdmin) continue

          const notif = new Record(notifCol)
          notif.set('title', titulo)
          notif.set('message', msg)
          notif.set('type', 'maintenance_request')
          notif.set('link', '/manutencao')
          notif.set('read', false)
          notif.set('metadata', metadata)
          notif.set('target_user', userId)
          $app.save(notif)
        } catch (errUser) {
          console.log('[MANUTENCAO_NOTIFY] erro ao notificar usuário:', errUser)
        }
      }
    }
  } catch (err) {
    console.log('[MANUTENCAO_NOTIFY] erro no onUpdate:', err)
  }
  e.next()
}, 'maintenance_records')
