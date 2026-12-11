/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1301 — CORREÇÃO DO BUG "Foi enviado, visualizado mas o status não foi alterado".
 *
 * CAUSA RAIZ: os hooks registravam as rotas APENAS como POST, mas a página
 * pública /os/:token abre por navegação (link de WhatsApp) e o PRIMEIRO pedido
 * que chega do navegador é um GET (logs: "GET /backend/v1/mrt/os-view/...  404
 * File not found"). Sem handler GET, o PocketBase responde 404 e nenhuma
 * escrita acontece. O POST via pb.send (fetch) só dispararia DEPOIS do GET —
 * e quando o GET 404a, o fluxo inteiro de tracking se perde.
 *
 * SOLUÇÃO: cada rota passa a aceitar GET e POST com a MESMA lógica (o GET não
 * lê nada do corpo — só o token do path). O GET devolve JSON; a página pública
 * é renderizada por rota de SPA separada (/os/:token), nunca por estas rotas.
 *
 * Rotas (mesmo comportamento nos dois métodos):
 *  - /backend/v1/mrt/os-view/:token     → viewed_at/view_count + notificação
 *  - /backend/v1/mrt/os-visited/:token  → status cliente_avisado a partir de
 *    'pronta' (nunca rebaixa entregue/retirado/cancelada), histórico
 *    'ABERTURA DO LINK' idempotente e notificação do criador
 *  - /backend/v1/mrt/os-confirm/:token  → confirmação de recebimento
 *    ('CONFIRMACAO DO CLIENTE')
 *
 * Regras mantidas: normalização igual à toUnifiedOrderStatus do front; só age
 * a partir de PRONTA; ABERTURA DO LINK idempotente; data/hora no created do
 * order_history. Lógica INLINE em cada callback (nada de helpers top-level —
 * pool separado da VM Goja). Filtros por interpolação direta de string
 * (bind params {:t} não resolvem neste runtime).
 */

const registerOsPublicRoutes = () => {
  // ---------------------------------------------------------------------------
  // 1) OS-VIEW: rastreamento de visualização (viewed_at/view_count + sino)
  // ---------------------------------------------------------------------------
  const osViewHandler = (e) => {
    try {
      const token = String(e.request.pathValue('token') || '')
        .trim()
        .replace(/'/g, "''")
      if (!token) {
        return e.json(400, { error: 'token ausente' })
      }

      // Interpolação direta (bind params {:t} não resolvem neste runtime).
      let order = null
      try {
        order = $app.findFirstRecordByFilter('service_orders', "share_token = '" + token + "'")
      } catch (_) {
        order = null
      }
      if (!order) {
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

      const viewCount = (Number(order.get('view_count')) || 0) + 1
      order.set('view_count', viewCount)
      if (firstView) order.set('viewed_at', new Date().toISOString())
      $app.save(order)

      // Sino GERENTE/ADMIN somente na PRIMEIRA visualização.
      if (firstView) {
        try {
          const respName = String(order.get('order_responsible') || order.get('responsible') || '')
            .trim()
            .toLowerCase()
          let creatorUserId = ''
          if (respName) {
            try {
              const sellers = $app.findRecordsByFilter(
                'sellers',
                "name = '" + respName + "'",
                '',
                1,
                0,
              )
              if (sellers.length > 0) {
                creatorUserId = String(sellers[0].get('user_account') || '').trim()
                if (!creatorUserId) {
                  const sellerEmail = String(sellers[0].get('email') || '')
                    .trim()
                    .toLowerCase()
                  if (sellerEmail) {
                    try {
                      const users = $app.findRecordsByFilter(
                        'users',
                        "email = '" + sellerEmail + "'",
                        '',
                        1,
                        0,
                      )
                      if (users.length > 0) creatorUserId = String(users[0].get('id') || '')
                    } catch (_) {}
                  }
                }
              }
            } catch (errSeller) {
              console.log('[OS_VIEW] erro ao resolver criador via sellers:', errSeller)
            }
          }
          if (creatorUserId) {
            const notifCol = $app.findCollectionByNameOrId('notifications')
            const notif = new Record(notifCol)
            notif.set('title', 'OS nº ' + (orderNumber || orderId) + ' visualizada pelo cliente')
            notif.set(
              'message',
              'O cliente ' +
                (clientName || '—') +
                ' abriu a OS nº ' +
                (orderNumber || orderId) +
                ' pelo link compartilhável.',
            )
            notif.set('type', 'order_viewed')
            notif.set('link', '/ordens-servico')
            notif.set('read', false)
            notif.set('target_user', creatorUserId)
            $app.save(notif)
          }
        } catch (errNotif) {
          console.log('[OS_VIEW] erro ao criar notificações:', errNotif)
        }
      }

      return e.json(200, {
        ok: true,
        order_id: orderId,
        first_view: firstView,
        view_count: viewCount,
      })
    } catch (err) {
      console.log('[OS_VIEW] erro na rota pública:', err)
      return e.json(500, { error: 'falha ao registrar visualização' })
    }
  }

  // ---------------------------------------------------------------------------
  // 2) OS-VISITED: abertura do link — status cliente_avisado a partir de pronta
  // ---------------------------------------------------------------------------
  const osVisitedHandler = (e) => {
    try {
      const token = String(e.request.pathValue('token') || '')
        .trim()
        .replace(/'/g, "''")
      if (!token) {
        return e.json(400, { error: 'token ausente' })
      }

      let order = null
      try {
        order = $app.findFirstRecordByFilter('service_orders', "share_token = '" + token + "'")
      } catch (_) {
        order = null
      }
      if (!order) {
        try {
          order = $app.findRecordById('service_orders', token)
        } catch (_) {
          return e.json(404, { error: 'OS não encontrada' })
        }
      }

      // --- normalização de status (inline, mesma tabela do toUnifiedOrderStatus) ---
      const rawStatus = String(order.get('status') || '')
      const norm = rawStatus
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\s_]+/g, ' ')
        .trim()
        .toLowerCase()
      let canonical = String(rawStatus || '').trim()
      if (!norm) canonical = 'Enviado a Produção'
      else if (norm === 'enviado a producao' || norm === 'aberta' || norm === 'em aberto')
        canonical = 'Enviado a Produção'
      else if (norm === 'em producao') canonical = 'em_producao'
      else if (norm === 'aguardando material') canonical = 'aguardando_material'
      else if (norm === 'pausada' || norm === 'pausa') canonical = 'pausada'
      else if (norm === 'retrabalho') canonical = 'retrabalho'
      else if (
        norm === 'pronta' ||
        norm === 'pronta finalizada' ||
        norm === 'finalizada' ||
        norm === 'finalizado'
      )
        canonical = 'pronta'
      else if (norm === 'cliente avisado' || norm === 'avisado cliente')
        canonical = 'cliente_avisado'
      else if (norm === 'entregue' || norm === 'retirado') canonical = 'entregue'
      else if (norm === 'cancelada') canonical = 'cancelada'

      const orderId = String(order.get('id') || '')
      const orderNumber = String(order.get('number') || '')
      const clientName = String(order.get('client_name') || '')

      // Nunca rebaixa: entregue/retirado/cancelada (ou já avisado) ficam como estão.
      if (
        canonical === 'entregue' ||
        canonical === 'cancelada' ||
        canonical === 'cliente_avisado'
      ) {
        return e.json(200, {
          ok: true,
          changed: false,
          reason: 'status_already_confirmed_or_beyond',
          status: rawStatus,
        })
      }

      let changed = false
      if (canonical === 'pronta') {
        order.set('status', 'cliente_avisado')
        $app.save(order)
        changed = true
      }

      // Idempotência: a abertura registra histórico/notificação UMA vez só.
      let alreadyOpened = false
      try {
        $app.findFirstRecordByFilter(
          'order_history',
          "order_id = '" + orderId + "' && acao = 'ABERTURA DO LINK'",
        )
        alreadyOpened = true
      } catch (_) {
        alreadyOpened = false
      }
      if (!alreadyOpened) {
        try {
          const histCol = $app.findCollectionByNameOrId('order_history')
          const hist = new Record(histCol)
          hist.set('order_id', orderId)
          hist.set('usuario', 'CLIENTE — LINK PUBLICO')
          hist.set('acao', 'ABERTURA DO LINK')
          hist.set(
            'detalhe',
            'CLIENTE (' +
              (clientName || 'CONTATO DO LINK') +
              ') ABRIU O LINK PUBLICO DA OS (MATERIAL FINALIZADO).' +
              (changed ? ' STATUS ATUALIZADO PARA CLIENTE AVISADO.' : ''),
          )
          $app.save(hist)
        } catch (errHist) {
          console.log('[OS_VISITED] erro ao gravar historico da abertura:', errHist)
        }

        // Notifica o criador (vendedores -> user_account / e-mail -> users).
        try {
          const respName = String(order.get('order_responsible') || order.get('responsible') || '')
            .trim()
            .toLowerCase()
          let creatorUserId = ''
          if (respName) {
            try {
              const sellers = $app.findRecordsByFilter(
                'sellers',
                "name = '" + respName + "'",
                '',
                1,
                0,
              )
              if (sellers.length > 0) {
                creatorUserId = String(sellers[0].get('user_account') || '').trim()
                if (!creatorUserId) {
                  const sellerEmail = String(sellers[0].get('email') || '')
                    .trim()
                    .toLowerCase()
                  if (sellerEmail) {
                    try {
                      const users = $app.findRecordsByFilter(
                        'users',
                        "email = '" + sellerEmail + "'",
                        '',
                        1,
                        0,
                      )
                      if (users.length > 0) creatorUserId = String(users[0].get('id') || '')
                    } catch (_) {}
                  }
                }
              }
            } catch (errSeller) {
              console.log('[OS_VISITED] erro ao resolver criador via sellers:', errSeller)
            }
          }
          if (creatorUserId) {
            const notifCol = $app.findCollectionByNameOrId('notifications')
            const notif = new Record(notifCol)
            notif.set(
              'title',
              'OS nº ' + (orderNumber || orderId) + ' — cliente abriu o link público',
            )
            notif.set(
              'message',
              'O cliente ' +
                (clientName || '—') +
                ' abriu o link público da OS nº ' +
                (orderNumber || orderId) +
                (changed ? '. Status atualizado para CLIENTE AVISADO.' : '.'),
            )
            notif.set('type', 'order_link_opened')
            notif.set('link', '/ordens-servico')
            notif.set('read', false)
            notif.set('target_user', creatorUserId)
            $app.save(notif)
          }
        } catch (errNotif) {
          console.log('[OS_VISITED] erro ao criar notificação de abertura:', errNotif)
        }
      }

      return e.json(200, {
        ok: true,
        changed: changed,
        reason: changed ? 'status_advanced_on_open' : 'history_already_recorded',
        status: String(order.get('status') || ''),
      })
    } catch (err) {
      console.log('[OS_VISITED] erro na rota de abertura do link:', err)
      return e.json(500, { error: 'falha ao registrar abertura do link' })
    }
  }

  // ---------------------------------------------------------------------------
  // 3) OS-CONFIRM: confirmação de recebimento do MATERIAL FINALIZADO
  // ---------------------------------------------------------------------------
  const osConfirmHandler = (e) => {
    try {
      const token = String(e.request.pathValue('token') || '')
        .trim()
        .replace(/'/g, "''")
      if (!token) {
        return e.json(400, { error: 'token ausente' })
      }

      let order = null
      try {
        order = $app.findFirstRecordByFilter('service_orders', "share_token = '" + token + "'")
      } catch (_) {
        order = null
      }
      if (!order) {
        try {
          order = $app.findRecordById('service_orders', token)
        } catch (_) {
          return e.json(404, { error: 'OS não encontrada' })
        }
      }

      // --- normalização de status (inline, mesma tabela do toUnifiedOrderStatus) ---
      const rawStatus = String(order.get('status') || '')
      const norm = rawStatus
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\s_]+/g, ' ')
        .trim()
        .toLowerCase()
      let canonical = String(rawStatus || '').trim()
      if (!norm) canonical = 'Enviado a Produção'
      else if (norm === 'enviado a producao' || norm === 'aberta' || norm === 'em aberto')
        canonical = 'Enviado a Produção'
      else if (norm === 'em producao') canonical = 'em_producao'
      else if (norm === 'aguardando material') canonical = 'aguardando_material'
      else if (norm === 'pausada' || norm === 'pausa') canonical = 'pausada'
      else if (norm === 'retrabalho') canonical = 'retrabalho'
      else if (
        norm === 'pronta' ||
        norm === 'pronta finalizada' ||
        norm === 'finalizada' ||
        norm === 'finalizado'
      )
        canonical = 'pronta'
      else if (norm === 'cliente avisado' || norm === 'avisado cliente')
        canonical = 'cliente_avisado'
      else if (norm === 'entregue' || norm === 'retirado') canonical = 'entregue'
      else if (norm === 'cancelada') canonical = 'cancelada'

      const orderId = String(order.get('id') || '')
      const orderNumber = String(order.get('number') || '')
      const clientName = String(order.get('client_name') || '')

      // Confirmação só faz sentido a partir de PRONTA; nunca rebaixa.
      if (canonical === 'entregue' || canonical === 'cancelada') {
        return e.json(200, {
          ok: true,
          changed: false,
          reason: 'status_already_beyond',
          status: rawStatus,
        })
      }
      if (canonical !== 'pronta' && canonical !== 'cliente_avisado') {
        return e.json(409, {
          ok: false,
          changed: false,
          reason: 'material_not_ready',
          status: rawStatus,
        })
      }

      let changed = false
      if (canonical === 'pronta') {
        order.set('status', 'cliente_avisado')
        $app.save(order)
        changed = true
      }

      // Histórico da confirmação (data/hora no created) — idempotente.
      let alreadyConfirmed = false
      try {
        $app.findFirstRecordByFilter(
          'order_history',
          "order_id = '" + orderId + "' && acao = 'CONFIRMACAO DO CLIENTE'",
        )
        alreadyConfirmed = true
      } catch (_) {
        alreadyConfirmed = false
      }
      if (!alreadyConfirmed) {
        try {
          const histCol = $app.findCollectionByNameOrId('order_history')
          const hist = new Record(histCol)
          hist.set('order_id', orderId)
          hist.set('usuario', 'CLIENTE — LINK PUBLICO')
          hist.set('acao', 'CONFIRMACAO DO CLIENTE')
          hist.set(
            'detalhe',
            'CLIENTE (' +
              (clientName || 'CONTATO DO LINK') +
              ') CONFIRMOU O RECEBIMENTO DO MATERIAL FINALIZADO PELO LINK PUBLICO DA OS. STATUS: ' +
              (rawStatus || '—') +
              ' -> CLIENTE AVISADO',
          )
          $app.save(hist)
        } catch (errHist) {
          console.log('[OS_CONFIRM] erro ao gravar historico da confirmacao:', errHist)
        }

        // Notifica o criador (vendedores -> user_account / e-mail -> users).
        try {
          const respName = String(order.get('order_responsible') || order.get('responsible') || '')
            .trim()
            .toLowerCase()
          let creatorUserId = ''
          if (respName) {
            try {
              const sellers = $app.findRecordsByFilter(
                'sellers',
                "name = '" + respName + "'",
                '',
                1,
                0,
              )
              if (sellers.length > 0) {
                creatorUserId = String(sellers[0].get('user_account') || '').trim()
                if (!creatorUserId) {
                  const sellerEmail = String(sellers[0].get('email') || '')
                    .trim()
                    .toLowerCase()
                  if (sellerEmail) {
                    try {
                      const users = $app.findRecordsByFilter(
                        'users',
                        "email = '" + sellerEmail + "'",
                        '',
                        1,
                        0,
                      )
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
          console.log('[OS_CONFIRM] erro ao criar notificação de confirmação:', errNotif)
        }
      }

      return e.json(200, {
        ok: true,
        changed: changed,
        status: 'cliente_avisado',
        previous_status: rawStatus,
      })
    } catch (err) {
      console.log('[OS_CONFIRM] erro na rota pública de confirmação:', err)
      return e.json(500, { error: 'falha ao confirmar recebimento' })
    }
  }

  // GET + POST para as três rotas: o link público abre por navegação (GET) e o
  // front também dispara POST via pb.send — MESMA lógica nos dois métodos.
  routerAdd('GET', '/backend/v1/mrt/os-view/{token}', osViewHandler)
  routerAdd('POST', '/backend/v1/mrt/os-view/{token}', osViewHandler)
  routerAdd('GET', '/backend/v1/mrt/os-visited/{token}', osVisitedHandler)
  routerAdd('POST', '/backend/v1/mrt/os-visited/{token}', osVisitedHandler)
  routerAdd('GET', '/backend/v1/mrt/os-confirm/{token}', osConfirmHandler)
  routerAdd('POST', '/backend/v1/mrt/os-confirm/{token}', osConfirmHandler)
}

registerOsPublicRoutes()
