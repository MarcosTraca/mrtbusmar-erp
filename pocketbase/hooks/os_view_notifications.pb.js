/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.803 — Rastreamento de visualização pública da OS (/os/<token>).
 *
 * Rota pública POST /api/mrt/os-view/:token — chamada pela página pública
 * VisualizacaoOSPublica.tsx ao montar (o updateRule de service_orders continua
 * fechado: a escrita acontece AQUI, server-side, sem afrouxar regras).
 *
 * - Grava viewed_at somente na PRIMEIRA visualização;
 * - incrementa view_count em toda visualização;
 * - cria notification type='order_viewed' ("OS nº X visualizada pelo cliente")
 *   APENAS na primeira visualização, para GERENTE/ADMINISTRADOR (mesmo critério
 *   do NotificationBell / manutencao_notifications).
 *
 * JSON body values precisam String() antes de .trim() (gotcha Goja 0.0.390).
 * Toda a lógica vive DENTRO do callback do router (pool separado da VM).
 */
routerAdd('POST', '/backend/v1/mrt/os-view/{token}', (e) => {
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
    const clientName = String(order.get('client_name') || '')
    const firstView = String(order.get('viewed_at') || '') === ''

    // viewed_at só na 1ª visualização; view_count sempre incrementa
    const payload = {
      view_count: (Number(order.get('view_count')) || 0) + 1,
    }
    if (firstView) payload.viewed_at = new Date().toISOString()
    order.set('view_count', payload.view_count)
    if (firstView) order.set('viewed_at', payload.viewed_at)
    $app.save(order)

    // Notificação só na PRIMEIRA visualização (não repete a cada abertura)
    if (firstView) {
      try {
        const titulo = 'OS nº ' + (orderNumber || orderId) + ' visualizada pelo cliente'
        const msg =
          'O cliente ' +
          (clientName || '—') +
          ' abriu a OS nº ' +
          (orderNumber || orderId) +
          ' pelo link compartilhável.'

        const metadata = {
          kind: 'order_viewed',
          order_id: orderId,
          order_number: orderNumber,
          client_name: clientName,
          viaPublicLink: true,
        }

        const notifCol = $app.findCollectionByNameOrId('notifications')
        const usuarios = $app.findAllRecords('users')
        for (const u of usuarios) {
          try {
            const userId = String(u.get('id') || '')
            if (!userId) continue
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
            notif.set('type', 'order_viewed')
            notif.set('link', '/ordens-servico')
            notif.set('read', false)
            notif.set('metadata', metadata)
            notif.set('target_user', userId)
            $app.save(notif)
          } catch (errUser) {
            console.log('[OS_VIEW] erro ao notificar usuário:', errUser)
          }
        }
      } catch (errNotif) {
        console.log('[OS_VIEW] erro ao criar notificações:', errNotif)
      }
    }

    return e.json(200, {
      ok: true,
      order_id: orderId,
      first_view: firstView,
      view_count: payload.view_count,
    })
  } catch (err) {
    console.log('[OS_VIEW] erro na rota pública:', err)
    return e.json(500, { error: 'falha ao registrar visualização' })
  }
})
