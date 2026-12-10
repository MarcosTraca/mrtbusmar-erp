/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1294/0.0.1296 — MATERIAL FINALIZADO: status pelo link público da OS.
 *
 * Duas rotas públicas (updateRule de service_orders permanece FECHADO — a
 * escrita acontece AQUI, server-side, mesmo padrão do os_view_notifications.pb.js):
 *
 * 1. POST /backend/v1/mrt/os-confirm/:token — cliente clicou em
 *    "CONFIRMACAO DE RECEBIMENTO" na VisualizacaoOSPublica. Grava o histórico
 *    'CONFIRMACAO DO CLIENTE' (0.0.1296) e notifica o criador.
 * 2. POST /backend/v1/mrt/os-visited/:token — cliente ABRIU o link público
 *    (0.0.1296). Se o material esta PRONTO, o status ja muda para
 *    'cliente_avisado' na hora, sem precisar confirmar; grava o histórico
 *    'ABERTURA DO LINK' uma unica vez (idempotente) e notifica o criador.
 *
 * Regras de negócio (comuns as duas rotas):
 * - Normaliza o status atual com a MESMA tabela de toUnifiedOrderStatus (front:
 *   legados 'avisado cliente'/'avisado_cliente' = 'cliente_avisado');
 * - NUNCA rebaixa: 'cliente_avisado', 'entregue'/'retirado' e 'cancelada' ficam como estao;
 * - So avanca a partir de 'pronta' (PRONTA/FINALIZADA — mesmo gate do link publico);
 * - Historico: data/hora = autodate do registro order_history (gravado no ato).
 *
 * JSON body values precisam String() antes de .trim() (gotcha Goja 0.0.390).
 * Toda a lógica vive DENTRO do callback do router (pool separado da VM).
 */

// Tabela de status canônica compartilhada pelas duas rotas (mesma do front).
function osConfirmCanonicalStatus(rawStatus) {
  const norm = String(rawStatus || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s_]+/g, ' ')
    .trim()
    .toLowerCase()
  if (!norm) return 'Enviado a Produção'
  if (norm === 'enviado a producao' || norm === 'aberta' || norm === 'em aberto')
    return 'Enviado a Produção'
  if (norm === 'em producao') return 'em_producao'
  if (norm === 'aguardando material') return 'aguardando_material'
  if (norm === 'pausada' || norm === 'pausa') return 'pausada'
  if (norm === 'retrabalho') return 'retrabalho'
  if (
    norm === 'pronta' ||
    norm === 'pronta finalizada' ||
    norm === 'finalizada' ||
    norm === 'finalizado'
  )
    return 'pronta'
  if (norm === 'cliente avisado' || norm === 'avisado cliente') return 'cliente_avisado'
  if (norm === 'entregue' || norm === 'retirado') return 'entregue'
  if (norm === 'cancelada') return 'cancelada'
  return String(rawStatus || '').trim()
}

// Verifica se a ordem já tem a ação no histórico (idempotência: abrir o link
// várias vezes NÃO duplica histórico nem notificação).
function osConfirmHistoryExists(orderId, acao) {
  try {
    $app.findFirstRecordByFilter('order_history', "order_id = '{:id}' && acao = '{:acao}'", {
      id: String(orderId || ''),
      acao: String(acao || ''),
    })
    return true
  } catch (_) {
    return false
  }
}

// Grava o evento no histórico da OS (ordem_history: order_id/usuario/acao/detalhe;
// data e hora ficam no campo created gravado no ato).
function osConfirmRecordHistory(orderId, usuario, acao, detalhe) {
  try {
    const col = $app.findCollectionByNameOrId('order_history')
    const rec = new Record(col)
    rec.set('order_id', String(orderId || ''))
    rec.set(
      'usuario',
      String(usuario || 'SISTEMA')
        .toUpperCase()
        .trim(),
    )
    rec.set(
      'acao',
      String(acao || '')
        .toUpperCase()
        .trim(),
    )
    rec.set(
      'detalhe',
      String(detalhe || '')
        .toUpperCase()
        .trim(),
    )
    $app.save(rec)
    return true
  } catch (err) {
    console.log('[OS_CONFIRM] erro ao gravar historico da OS:', err)
    return false
  }
}

// Notifica o criador da OS (mesma resolução vendedores→user_account/e-mail→users do os-view).
function osConfirmNotifyCreator(order, title, message, notifType) {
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
      notif.set('title', title)
      notif.set('message', message)
      notif.set('type', notifType)
      notif.set('link', '/ordens-servico')
      notif.set('read', false)
      notif.set('target_user', creatorUserId)
      $app.save(notif)
    }
  } catch (errNotif) {
    console.log('[OS_CONFIRM] erro ao criar notificação:', errNotif)
  }
}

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
    const canonical = osConfirmCanonicalStatus(rawStatus)

    // Confirmação só faz sentido a partir de PRONTA; nunca rebaixa.
    if (
      canonical === 'entregue' ||
      canonical === 'cancelada' ||
      osConfirmCanonicalStatus('retirado') === canonical
    ) {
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

    // [0.0.1296] Histórico da confirmação (data/hora no created) — idempotente:
    // só grava na PRIMEIRA confirmação, mesmo que o status já estivesse avançado.
    if (!osConfirmHistoryExists(orderId, 'CONFIRMACAO DO CLIENTE')) {
      osConfirmRecordHistory(
        orderId,
        'CLIENTE — LINK PUBLICO',
        'CONFIRMACAO DO CLIENTE',
        'CLIENTE (' +
          (clientName || 'CONTATO DO LINK') +
          ') CONFIRMOU O RECEBIMENTO DO MATERIAL FINALIZADO PELO LINK PUBLICO DA OS. STATUS: ' +
          (rawStatus || '—') +
          ' -> CLIENTE AVISADO',
      )
      osConfirmNotifyCreator(
        order,
        'OS nº ' + (orderNumber || orderId) + ' — cliente confirmou o recebimento',
        'O cliente ' +
          (clientName || '—') +
          ' confirmou o recebimento do material finalizado da OS nº ' +
          (orderNumber || orderId) +
          ' pelo link. Status atualizado para CLIENTE AVISADO.',
        'order_client_confirmed',
      )
    }

    return e.json(200, {
      ok: true,
      changed: changed,
      status: 'cliente_avisado',
      previous_status: rawStatus,
    })
  } catch (err) {
    console.log('[OS_CONFIRM] erro na rota pública:', err)
    return e.json(500, { error: 'falha ao confirmar recebimento' })
  }
})

// [0.0.1296] Abertura do link público: status muda para CLIENTE AVISADO na hora
// (material PRONTO), sem o cliente precisar confirmar. Idempotente.
routerAdd('POST', '/backend/v1/mrt/os-visited/{token}', (e) => {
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
    const canonical = osConfirmCanonicalStatus(rawStatus)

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
    if (!osConfirmHistoryExists(orderId, 'ABERTURA DO LINK')) {
      osConfirmRecordHistory(
        orderId,
        'CLIENTE — LINK PUBLICO',
        'ABERTURA DO LINK',
        'CLIENTE (' +
          (clientName || 'CONTATO DO LINK') +
          ') ABRIU O LINK PUBLICO DA OS (MATERIAL FINALIZADO).' +
          (changed ? ' STATUS ATUALIZADO PARA CLIENTE AVISADO.' : ''),
      )
      osConfirmNotifyCreator(
        order,
        'OS nº ' + (orderNumber || orderId) + ' — cliente abriu o link público',
        'O cliente ' +
          (clientName || '—') +
          ' abriu o link público da OS nº ' +
          (orderNumber || orderId) +
          (changed ? '. Status atualizado para CLIENTE AVISADO.' : '.'),
        'order_link_opened',
      )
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
