/// <reference path="../pb_data/types.d.ts" />
/* eslint-disable */
/**
 * 0.0.950 — Confirmação de recebimento da Nota Fiscal (Etapa 3 do contas a receber).
 *
 * Rotas públicas (sem auth):
 *  - GET /backend/v1/mrt/nf-public/{token} — dados do lançamento para a página /nota/:token
 *    (nº da NF, cliente, valor, OS vinculada, parcelas, status de confirmação).
 *  - POST /backend/v1/mrt/nf-confirm/{token} — grava nf_confirmed_at (agora) e
 *    nf_confirmed_by (nome informado) e registra linha em finance_history.
 *
 * JSON body values precisam String() antes de .trim() (gotcha Goja 0.0.390).
 * Toda a lógica vive DENTRO da callback do router (pool separado da VM).
 */

routerAdd('GET', '/backend/v1/mrt/nf-public/{token}', (e) => {
  try {
    const token = String(e.request.pathValue('token') || '')
      .trim()
      .replace(/'/g, "''")
    if (!token) return e.json(400, { error: 'token ausente' })

    // [0.0.964] Filtro por interpolação direta (padrão do proposal_public_client.pb.js):
    // a forma com params {:t} não localizava o registro no Goja e a página pública
    // caía em "Nota fiscal não encontrada" mesmo com o token existente no banco.
    let entry = null
    try {
      entry = $app.findFirstRecordByFilter('finance_entries', "nf_share_token = '" + token + "'")
    } catch (errFind) {
      console.log('[NF_PUBLIC] filtro sem resultado para o token:', token, errFind)
      entry = null
    }
    if (!entry) return e.json(404, { error: 'Nota fiscal não encontrada' })

    let clientName = ''
    try {
      const clientId = String(entry.get('client') || '')
      if (clientId) {
        const client = $app.findRecordById('clients', clientId)
        clientName = String(client.get('trade_name') || '') || String(client.get('name') || '')
      }
    } catch (_) {
      clientName = ''
    }

    let orderNumber = String(entry.get('order_number') || '')
    const serviceOrderId = String(entry.get('service_order') || '')
    if (!orderNumber && serviceOrderId) {
      try {
        const order = $app.findRecordById('service_orders', serviceOrderId)
        orderNumber = String(order.get('number') || '')
      } catch (_) {
        orderNumber = ''
      }
    }

    let paymentMethodLabel = ''
    try {
      const pmId = String(entry.get('payment_method') || '')
      if (pmId) {
        const pm = $app.findRecordById('payment_methods', pmId)
        paymentMethodLabel = String(pm.get('name') || '')
      }
    } catch (_) {
      paymentMethodLabel = ''
    }

    const confirmedAt = String(entry.get('nf_confirmed_at') || '')
    return e.json(200, {
      invoice_number: String(entry.get('invoice_number') || ''),
      client_name: clientName,
      amount: Number(entry.get('amount')) || 0,
      due_date: String(entry.get('due_date') || ''),
      installment_number: Number(entry.get('installment_number')) || 0,
      total_installments: Number(entry.get('total_installments')) || 0,
      order_number: orderNumber,
      description: String(entry.get('description') || ''),
      payment_method: paymentMethodLabel,
      nf_confirmed_at: confirmedAt,
      nf_confirmed_by: String(entry.get('nf_confirmed_by') || ''),
      // [0.0.1363] nomes dos arquivos anexados à nota — a página pública usa
      // para montar os botões ABRIR/BAIXAR (rotas nf-file abaixo).
      attachments: entry.getStringSlice('attachments') || [],
    })
  } catch (err) {
    console.log('[NF_PUBLIC] erro na rota pública:', err)
    return e.json(500, { error: 'falha ao carregar dados da nota' })
  }
})

routerAdd('POST', '/backend/v1/mrt/nf-confirm/{token}', (e) => {
  try {
    const token = String(e.request.pathValue('token') || '')
      .trim()
      .replace(/'/g, "''")
    if (!token) return e.json(400, { error: 'token ausente' })

    let confirmedByName = ''
    try {
      const body = e.requestInfo().body
      confirmedByName = String((body && body.confirmed_by) || '')
        .trim()
        .slice(0, 120)
    } catch (_) {
      confirmedByName = ''
    }
    if (!confirmedByName) {
      return e.json(400, { error: 'Informe o nome de quem está confirmando o recebimento.' })
    }

    // [0.0.964] Mesma correção da leitura: interpolação direta em vez de params {:t}.
    let entry = null
    try {
      entry = $app.findFirstRecordByFilter('finance_entries', "nf_share_token = '" + token + "'")
    } catch (errFind) {
      console.log('[NF_CONFIRM] filtro sem resultado para o token:', token, errFind)
      entry = null
    }
    if (!entry) return e.json(404, { error: 'Nota fiscal não encontrada' })

    const alreadyAt = String(entry.get('nf_confirmed_at') || '')
    const alreadyBy = String(entry.get('nf_confirmed_by') || '')
    if (alreadyAt) {
      return e.json(200, {
        ok: true,
        already_confirmed: true,
        nf_confirmed_at: alreadyAt,
        nf_confirmed_by: alreadyBy,
      })
    }

    const nowIso = new Date().toISOString()
    entry.set('nf_confirmed_at', nowIso)
    entry.set('nf_confirmed_by', confirmedByName)
    $app.save(entry)

    const entryId = String(entry.get('id') || '')
    const invoiceNumber = String(entry.get('invoice_number') || '')

    // Linha em finance_history (mesma convenção do recordFinanceHistory no front)
    try {
      const histCol = $app.findCollectionByNameOrId('finance_history')
      const hist = new Record(histCol)
      hist.set('entry_id', entryId)
      hist.set('usuario', confirmedByName)
      hist.set('acao', 'RECEBIMENTO NF CONFIRMADO')
      hist.set(
        'detalhe',
        'Recebimento da NF ' +
          (invoiceNumber || '—') +
          ' confirmado pelo link público em ' +
          nowIso +
          ' por ' +
          confirmedByName +
          '.',
      )
      $app.save(hist)
    } catch (errHist) {
      console.log('[NF_CONFIRM] erro ao gravar finance_history:', errHist)
    }

    return e.json(200, {
      ok: true,
      already_confirmed: false,
      nf_confirmed_at: nowIso,
      nf_confirmed_by: confirmedByName,
    })
  } catch (err) {
    console.log('[NF_CONFIRM] erro na rota pública:', err)
    return e.json(500, { error: 'falha ao confirmar recebimento' })
  }
})

// ===== 0.0.1363 — Arquivos da NF servidos pelo MESMO token de compartilhamento =====
// Sem login: valida o nf_share_token e redireciona para o arquivo do campo
// 'attachments' de finance_entries (campo não-protected — o gate de acesso é o
// token). Sem token válido, sem anexo ou nome inexistente → 404.
// ?dl=1 força download (?download=1 do PocketBase); sem dl, abre inline (PDF).

routerAdd('GET', '/backend/v1/mrt/nf-file/{token}', (e) => {
  try {
    const token = String(e.request.pathValue('token') || '')
      .trim()
      .replace(/'/g, "''")
    if (!token) return e.json(400, { error: 'token ausente' })

    // [0.0.964] filtro por interpolação direta (params {:t} não resolvem no Goja)
    let entry = null
    try {
      entry = $app.findFirstRecordByFilter('finance_entries', "nf_share_token = '" + token + "'")
    } catch (errFind) {
      entry = null
    }
    if (!entry) return e.json(404, { error: 'Nota fiscal não encontrada' })

    const files = entry.getStringSlice('attachments') || []
    if (files.length === 0) return e.json(404, { error: 'Nenhum arquivo anexado à nota' })

    // sem {filename} na rota: serve o primeiro anexo (comportamento "ABRIR NOTA")
    return e.redirect(
      302,
      '/api/files/finance_entries/' +
        String(entry.get('id')) +
        '/' +
        encodeURIComponent(String(files[0])),
    )
  } catch (err) {
    console.log('[NF_FILE] erro na rota pública (primeiro anexo):', err)
    return e.json(500, { error: 'falha ao abrir o arquivo da nota' })
  }
})

routerAdd('GET', '/backend/v1/mrt/nf-file/{token}/{filename}', (e) => {
  try {
    const token = String(e.request.pathValue('token') || '')
      .trim()
      .replace(/'/g, "''")
    const filename = String(e.request.pathValue('filename') || '').trim()
    if (!token) return e.json(400, { error: 'token ausente' })
    if (!filename) return e.json(400, { error: 'arquivo não informado' })

    let entry = null
    try {
      entry = $app.findFirstRecordByFilter('finance_entries', "nf_share_token = '" + token + "'")
    } catch (errFind) {
      entry = null
    }
    if (!entry) return e.json(404, { error: 'Nota fiscal não encontrada' })

    const files = entry.getStringSlice('attachments') || []
    let found = ''
    for (let i = 0; i < files.length; i++) {
      if (String(files[i]) === filename) {
        found = String(files[i])
        break
      }
    }
    if (!found) return e.json(404, { error: 'Arquivo não encontrado na nota' })

    let url =
      '/api/files/finance_entries/' + String(entry.get('id')) + '/' + encodeURIComponent(found)
    if (String(e.request.url.query().get('dl') || '') === '1') url += '?download=1'
    return e.redirect(302, url)
  } catch (err) {
    console.log('[NF_FILE] erro na rota pública (arquivo):', err)
    return e.json(500, { error: 'falha ao abrir o arquivo da nota' })
  }
})
