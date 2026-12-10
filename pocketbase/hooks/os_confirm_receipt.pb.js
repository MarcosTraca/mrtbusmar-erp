/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1294 — Confirmação de recebimento do MATERIAL FINALIZADO pelo cliente
 * na página pública da OS (/os/<token>).
 *
 * Rota pública POST /backend/v1/mrt/os-confirm/:token — chamada quando o
 * cliente clica em "CONFIRMAR RECEBIMENTO" na VisualizacaoOSPublica.
 * O updateRule de service_orders permanece FECHADO: a escrita acontece AQUI,
 * server-side, sem afrouxar regras (mesmo padrão do os_view_notifications.pb.js).
 *
 * Regras de negócio (Parte D do fluxo MATERIAL FINALIZADO):
 * - Normaliza o status atual com toUnifiedOrderStatus (mesma tabela do front:
 *   legados 'avisado cliente'/'avisado_cliente' = 'cliente_avisado');
 * - Não rebaixa: se a OS já está em 'cliente_avisado', 'entregue'/'retirado'
 *   ou 'cancelada', NADA muda (respeita isManualHoldOrderStatus);
 * - Só avança para 'cliente_avisado' quando o status atual é 'pronta'
 *   (PRONTA/FINALIZADA — mesmo gate do link público);
 * - Cria notificação 'order_client_confirmed' para o criador da OS
 *   (mesma resolução vendedores→user_account/e-mail→users do os-view).
 *
 * JSON body values precisam String() antes de .trim() (gotcha Goja 0.0.390).
 * Toda a lógica vive DENTRO do callback do router (pool separado da VM).
 */
routerAdd('POST', '/backend/v1/mrt/os-confirm/{token}', (e) => {
  try {
    const token = String(e.request.pathValue('token') || '')
      .trim()
      .replace(/'/g, "''")
    if (!token) {
      return e.json(400, { error: 'token ausente' })
    }

    let order = null
    try {
      order = $app.findFirstRecordByFilter('service_orders', "share_token = '{:t}'", { t: token })
    } catch (_) {
      order = null
    }

    if (!order) {
      // Fallback: token antigo pode ser o próprio ID da OS
      try {
        order = $app.findRecordById('service_orders', token)
      } catch (_) {
        return e.json(404, { error: 'OS não encontrada' })
      }
    }

    const orderId = String(order.get('id') || '')
    const orderNumber = String(order.get('number') || '')
    const rawStatus = String(order.get('status') || '')
    const clientName = String(order.get('client_name') || '')

    // Normalização de legados — MESMA tabela de toUnifiedOrderStatus (front)
    const norm = (v) =>
      String(v || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\s_]+/g, ' ')
        .trim()
        .toLowerCase()

    const canonical = (() => {
      const k = norm(rawStatus)
      if (!k) return 'Enviado a Produção'
      if (k === 'enviado a producao' || k === 'aberta' || k === 'em aberto')
        return 'Enviado a Produção'
      if (k === 'em producao') return 'em_producao'
      if (k === 'aguardando material') return 'aguardando_material'
      if (k === 'pausada' || k === 'pausa') return 'pausada'
      if (k === 'retrabalho') return 'retrabalho'
      if (k === 'pronta' || k === 'pronta finalizada' || k === 'finalizada' || k === 'finalizado')
        return 'pronta'
      if (k === 'cliente avisado' || k === 'avisado cliente') return 'cliente_avisado'
      if (k === 'entregue' || k === 'retirado') return 'entregue'
      if (k === 'cancelada') return 'cancelada'
      return rawStatus.trim()
    })()

    // Já avisado (ou além — entregue/retirado/cancelada): nunca rebaixa nem repete
    if (
      canonical === 'cliente_avisado' ||
      canonical === 'entregue' ||
      canonical === 'cancelada' ||
      norm(rawStatus) === 'retirado'
    ) {
      return e.json(200, {
        ok: true,
        changed: false,
        reason: 'status_already_confirmed_or_beyond',
        status: rawStatus,
      })
    }

    // Gate: só confirma a partir de PRONTA (mesmo gate do link público)
    if (canonical !== 'pronta') {
      return e.json(409, {
        ok: false,
        changed: false,
        reason: 'material_not_ready',
        status: rawStatus,
      })
    }

    order.set('status', 'cliente_avisado')
    $app.save(order)

    // Notificação para o criador da OS (mesma resolução do os-view)
    try {
      const respName = String(order.get('order_responsible') || order.get('responsible') || '')
        .trim()
        .toLowerCase()

      let creatorUserId = ''
      if (respName) {
        try {
          const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
            nm: respName,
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
          console.log('[OS_CONFIRM] erro ao resolver criador via sellers:', errSeller)
        }
      }

      if (creatorUserId) {
        const notifCol = $app.findCollectionByNameOrId('notifications')
        const notif = new Record(notifCol)
        notif.set(
          'title',
          'OS nº ' + (orderNumber || orderId) + ' — cliente confirmou o recebimento',
        )
        notif.set(
          'message',
          'O cliente ' +
            (clientName || '—') +
            ' confirmou o recebimento do material finalizado da OS nº ' +
            (orderNumber || orderId) +
            ' pelo link. Status atualizado para CLIENTE AVISADO.',
        )
        notif.set('type', 'order_client_confirmed')
        notif.set('link', '/ordens-servico')
        notif.set('read', false)
        notif.set('target_user', creatorUserId)
        $app.save(notif)
      }
    } catch (errNotif) {
      console.log('[OS_CONFIRM] erro ao criar notificação:', errNotif)
    }

    return e.json(200, {
      ok: true,
      changed: true,
      status: 'cliente_avisado',
      previous_status: rawStatus,
    })
  } catch (err) {
    console.log('[OS_CONFIRM] erro na rota pública:', err)
    return e.json(500, { error: 'falha ao confirmar recebimento' })
  }
})
