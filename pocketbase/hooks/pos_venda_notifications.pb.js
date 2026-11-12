/// <reference path="../pb_data/types.d.ts" />
/**
 * pos_venda_notifications.pb.js — 0.0.654
 * Aviso diário de PÓS-VENDA & COBRANÇA (nível 1: apenas notifica, nunca envia mensagem).
 *
 * Agendado (cron 07:10) e reexecutável on demand via rota autenticada:
 *   POST /api/mrt/pos-venda/aviso  { "secret": "<MRT_POS_VENDA_SECRET>" }
 *
 * Grava notifications type='pos_venda_pendencia' (link /pos-venda, SEM som) para os usuários
 * dos departamentos Financeiro, Gerência e Administrador quando houver:
 *  - títulos a receber vencendo hoje/amanhã, ou vencidos;
 *  - OS entregue há 7+ dias sem contato de retorno (crm_pos_venda não cancelado).
 */
const POS_VENDA_LINK = '/pos-venda'
const POS_VENDA_TYPE = 'pos_venda_pendencia'
const POS_VENDA_DEDUP_DAYS = 1

cronAdd('pos_venda_aviso_diario', '10 7 * * *', () => {
  try {
    gerarAvisoPosVenda()
  } catch (err) {
    console.log('[pos-venda] falha no aviso diário: ' + err)
  }
})

routerAdd(
  'POST',
  '/mrt/pos-venda/aviso',
  (e) => {
    const secret = $os.getenv('MRT_POS_VENDA_SECRET', '')
    const body = e.requestInfo().body || {}
    if (secret !== '' && String(body.secret || '') !== secret) {
      return e.json(401, { error: 'não autorizado' })
    }
    const res = gerarAvisoPosVenda()
    return e.json(200, res)
  },
  $apis.requireAuth(),
)

function gerarAvisoPosVenda() {
  // --- Janelas de data ---
  const fmt = (d) => d.toISOString().replace('T', ' ').substring(0, 10)
  const hoje = new Date()
  const amanha = new Date()
  amanha.setDate(amanha.getDate() + 1)
  const limiteEntrega = new Date()
  limiteEntrega.setDate(limiteEntrega.getDate() - 7)
  const dHoje = fmt(hoje)
  const dAmanha = fmt(amanha)
  const dEntregaLimite = fmt(limiteEntrega)

  // --- Pós-venda: OS entregues há 7+ dias sem contato posterior ---
  const orders = $app.findRecordsByFilter(
    'service_orders',
    "delivered_at != '' && delivered_at <= {:d}",
    '-delivered_at',
    300,
    0,
    { d: dEntregaLimite },
  )
  const comRetorno = {}
  try {
    const contatos = $app.findRecordsByFilter(
      'crm_pos_venda',
      "status != 'CANCELADO'",
      '-created',
      800,
      0,
    )
    contatos.forEach((c) => {
      comRetorno[c.getString('service_order')] = true
    })
  } catch (err) {
    console.log('[pos-venda] falha ao ler crm_pos_venda: ' + err)
  }
  const osPendentes = orders.filter((o) => !comRetorno[o.id])

  // --- Financeiro: a vencer hoje/amanhã + vencidos ---
  const aVencer = $app.findRecordsByFilter(
    'finance_entries',
    "type = 'receivable' && status != 'pago' && due_date >= {:d1} && due_date <= {:d2}",
    'due_date',
    300,
    0,
    { d1: dHoje, d2: dAmanha },
  )
  const vencidos = $app.findRecordsByFilter(
    'finance_entries',
    "type = 'receivable' && status != 'pago' && due_date < {:d}",
    'due_date',
    300,
    0,
    { d: dHoje },
  )

  const totalOS = osPendentes.length
  const totalAVencer = aVencer.length
  const totalVencidos = vencidos.length
  if (totalOS + totalAVencer + totalVencidos === 0) {
    return { os: 0, a_vencer: 0, vencidos: 0, notificados: 0 }
  }

  const partes = []
  if (totalOS > 0) partes.push(totalOS + ' OS aguardando pós-venda (7+ dias da entrega)')
  if (totalAVencer > 0) partes.push(totalAVencer + ' título(s) a vencer em 2 dias')
  if (totalVencidos > 0) partes.push(totalVencidos + ' título(s) vencido(s)')

  const titulo =
    'Pós-venda & Cobrança: ' +
    partes.join(', ') +
    (partes.length > 1 ? ' — revisar em /pos-venda' : ' — revisar em /pos-venda')
  const mensagem =
    'Há pendências para revisão humana: ' +
    partes.join(', ') +
    '. Abra PÓS-VENDA & COBRANÇA para ver as mensagens prontas antes de qualquer envio.'

  // --- Destinatários: usuários ativos de Financeiro, Gerência e Administrador ---
  const alvo = ['FINANCEIRO', 'GERÊNCIA', 'ADMINISTRADOR']
  let destinatarios = []
  try {
    destinatarios = $app.findRecordsByFilter('users', '', '', 1000, 0).filter((u) => {
      if (u.getBool('is_blocked')) return false
      const role = String(u.getString('role') || '').toUpperCase()
      if (alvo.includes(role)) return true
      try {
        const dep = $app.findRecordById('departments', u.getString('department'))
        const nomeDep = String(dep.getString('name') || '').toUpperCase()
        return alvo.some((a) => nomeDep.indexOf(a) !== -1)
      } catch (err) {
        return false
      }
    })
  } catch (err) {
    console.log('[pos-venda] falha ao listar usuários: ' + err)
    return { os: totalOS, a_vencer: totalAVencer, vencidos: totalVencidos, notificados: 0 }
  }

  // --- Deduplicação: uma notificação por usuário por dia ---
  const desde = new Date()
  desde.setDate(desde.getDate() - POS_VENDA_DEDUP_DAYS)
  const existentes = {}
  try {
    const recentes = $app.findRecordsByFilter(
      'notifications',
      "type = '" + POS_VENDA_TYPE + "' && created >= {:d}",
      '-created',
      1000,
      0,
      { d: desde.toISOString().replace('T', ' ').substring(0, 19).replace('T', ' ') },
    )
    recentes.forEach((n) => {
      const alvo = n.getString('target_user')
      if (alvo !== '') existentes[alvo] = true
    })
  } catch (err) {
    console.log('[pos-venda] falha ao checar deduplicação: ' + err)
  }

  let criadas = 0
  const collection = $app.findCollectionByNameOrId('notifications')
  destinatarios.forEach((u) => {
    if (existentes[u.id]) return
    const n = new Record(collection)
    n.set('title', titulo)
    n.set('message', mensagem)
    n.set('type', POS_VENDA_TYPE)
    n.set('link', POS_VENDA_LINK)
    n.set('read', false)
    n.set('target_user', u.id)
    $app.save(n)
    criadas++
  })

  console.log(
    '[pos-venda] aviso: ' +
      totalOS +
      ' OS, ' +
      totalAVencer +
      ' a vencer, ' +
      totalVencidos +
      ' vencidos, ' +
      criadas +
      ' notificações',
  )
  return { os: totalOS, a_vencer: totalAVencer, vencidos: totalVencidos, notificados: criadas }
}
