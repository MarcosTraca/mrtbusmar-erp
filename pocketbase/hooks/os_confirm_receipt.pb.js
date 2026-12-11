/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1296 — MATERIAL FINALIZADO: status pelo link público da OS.
 *
 * Duas rotas públicas (updateRule de service_orders permanece FECHADO — a
 * escrita acontece AQUI, server-side, mesmo padrão do os_view_notifications.pb.js):
 *
 * 1. POST /backend/v1/mrt/os-confirm/:token — cliente clicou em
 *    "CONFIRMACAO DE RECEBIMENTO" na VisualizacaoOSPublica. Grava o histórico
 *    'CONFIRMACAO DO CLIENTE' e notifica o criador.
 * 2. POST /backend/v1/mrt/os-visited/:token — cliente ABRIU o link público. Se
 *    o material esta PRONTO, o status muda para 'cliente_avisado' na hora, sem
 *    confirmar; grava o histórico 'ABERTURA DO LINK' e notifica o criador.
 *
 * Regras comuns:
 * - Normaliza o status com a MESMA tabela de toUnifiedOrderStatus (front);
 * - NUNCA rebaixa: 'cliente_avisado', 'entregue'/'retirado' e 'cancelada' ficam;
 * - So avanca a partir de 'pronta' (PRONTA/FINALIZADA — mesmo gate do link publico);
 * - Idempotente: abrir/confirmar repetido NAO duplica historico nem notificacao;
 * - Data/hora ficam no campo created do registro order_history (gravado no ato).
 *
 * IMPORTANTE (JSVM/PocketBase): callbacks rodam em pool separado — NADA de
 * funcoes/constantes top-level referenciadas dentro do callback. Toda a logica
 * (normalizacao, historico, notificacao) vive INLINE em cada callback (logica
 * duplicada de proposito, padrao apply_fees/legacy_attachments_convert).
 * JSON body values precisam String() antes de .trim() (gotcha Goja).
 * Filtro '~' com aspas duplas escapadas acha 0 neste runtime — usar comparacao exata.
 */

routerAdd('POST', '/backend/v1/mrt/os-confirm/{token}', (e) => {
  try {
    const token = String(e.request.pathValue('token') || '')
      .trim()
      .replace(/'/g, "''")
    if (!token) {
      return e.json(400, { error: 'token ausente' })
    }

    // Goja/PocketBase deste runtime NAO resolve bind params ({:t}) em
    // findFirstRecordByFilter — memoria do projeto (apply_fees): filtrar por
    // interpolacao direta. Token ja vem sanitizado de aspas simples.
    let order = null
    try {
      order = $app.findFirstRecordByFilter('service_orders', "share_token = '" + token + "'")
    } catch (_) {
      order = null
    }
    if (!order) {
      // Fallback: token antigo pode ser o proprio ID da OS
      try {
        order = $app.findRecordById('service_orders', token)
      } catch (_) {
        return e.json(404, { error: 'OS não encontrada' })
      }
    }

    // --- normalizacao de status (inline, mesma tabela do toUnifiedOrderStatus) ---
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
    else if (norm === 'cliente avisado' || norm === 'avisado cliente') canonical = 'cliente_avisado'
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

    // Historico da confirmação (data/hora no created) — idempotente: só grava na
    // PRIMEIRA confirmação, mesmo que o status já estivesse avançado.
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
})

// Abertura do link público: status muda para CLIENTE AVISADO na hora (material
// PRONTO), sem o cliente precisar confirmar. Idempotente.
routerAdd('POST', '/backend/v1/mrt/os-visited/{token}', (e) => {
  try {
    const token = String(e.request.pathValue('token') || '')
      .trim()
      .replace(/'/g, "''")
    if (!token) {
      return e.json(400, { error: 'token ausente' })
    }

    // Mesma correcao bind params -> interpolacao direta da rota acima.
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

    // --- normalizacao de status (inline, mesma tabela do toUnifiedOrderStatus) ---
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
    else if (norm === 'cliente avisado' || norm === 'avisado cliente') canonical = 'cliente_avisado'
    else if (norm === 'entregue' || norm === 'retirado') canonical = 'entregue'
    else if (norm === 'cancelada') canonical = 'cancelada'

    const orderId = String(order.get('id') || '')
    const orderNumber = String(order.get('number') || '')
    const clientName = String(order.get('client_name') || '')

    // Nunca rebaixa: entregue/retirado/cancelada (ou já avisado) ficam como estão.
    if (canonical === 'entregue' || canonical === 'cancelada' || canonical === 'cliente_avisado') {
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
        console.log('[OS_CONFIRM] erro ao gravar historico da abertura:', errHist)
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
            console.log('[OS_CONFIRM] erro ao resolver criador via sellers (abertura):', errSeller)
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
        console.log('[OS_CONFIRM] erro ao criar notificação de abertura:', errNotif)
      }
    }

    return e.json(200, {
      ok: true,
      changed: changed,
      reason: changed ? 'status_advanced_on_open' : 'history_already_recorded',
      status: String(order.get('status') || ''),
    })
  } catch (err) {
    console.log('[OS_CONFIRM] erro na rota de abertura do link:', err)
    return e.json(500, { error: 'falha ao registrar abertura do link' })
  }
})
