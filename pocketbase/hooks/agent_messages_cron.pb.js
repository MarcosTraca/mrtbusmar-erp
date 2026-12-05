/// <reference path="../pb_data/types.d.ts" />
/**
 * agent_messages_cron.pb.js — cron diário do agente de Pós-venda & Cobrança Financeira.
 *
 * Lê a configuração em agent_config (por tipo) e, para cada tipo ATIVO:
 *  - pos_venda: OS com delivered_at há EXATAMENTE {days} dias (sem retorno em crm_pos_venda)
 *  - financeiro_a_vencer: contas a receber com vencimento em {days} dias
 *  - financeiro_vencido: contas a receber vencidas desde {days} dia(s)
 * Grava notifications type='pos_venda_pendencia' (sem som) para os responsáveis:
 *  - pós-venda: Comercial, Financeiro, Gerência, Administrador
 *  - financeiro: Financeiro, Gerência, Administrador
 * Dedupe por usuário/dia (padrão pos_venda_notifications.pb.js).
 */
cronAdd('agent_mensagens_diarias', '07:15', () => {
  const HOJE = new Date().toISOString().slice(0, 10)

  const addDaysISO = (baseISO, n) => {
    const d = new Date(baseISO + 'T00:00:00Z')
    d.setUTCDate(d.getUTCDate() + n)
    return d.toISOString().slice(0, 10)
  }

  const tryFind = (collection, filter) => {
    try {
      return $app.findFirstRecordByFilter(collection, filter)
    } catch (_) {
      return null
    }
  }

  const loadConfig = (tipo) => {
    const rec = tryFind('agent_config', "tipo = '" + tipo + "'")
    if (!rec || !rec.getBool('active')) return null
    let templates = []
    try {
      templates = JSON.parse(rec.getString('templates') || '[]')
    } catch (_) {}
    return { days: rec.getInt('days'), label: rec.getString('label'), templates }
  }

  // Notifica responsáveis (dedupe por usuário/dia/tipo-ref)
  const notify = (userIds, titulo, corpo, link, dedupeRef) => {
    const unique = []
    userIds.forEach((id) => {
      if (id && unique.indexOf(id) === -1) unique.push(id)
    })
    unique.forEach((uid) => {
      const dedupeKey = 'agent_' + dedupeRef
      const dup = $app.findFirstRecordByFilter(
        'notifications',
        "user = '" +
          uid +
          "' && type = 'pos_venda_pendencia' && created >= '" +
          HOJE +
          " 00:00:00.000Z' && data ~ '" +
          dedupeKey +
          "'",
      )
      if (dup) return
      const n = new Record($app.findCollectionByNameOrId('notifications'))
      n.set('user', uid)
      n.set('type', 'pos_venda_pendencia')
      n.set('title', titulo)
      n.set('body', corpo)
      n.set('link', link)
      n.set('read', false)
      n.set('data', JSON.stringify({ key: dedupeKey, date: HOJE }))
      $app.save(n)
    })
  }

  const targetUsers = (deptos) => {
    const ids = []
    try {
      const users = $app.findRecordsByFilter(
        'users',
        "department ~ '" + deptos.join("' || department ~ '") + "'",
        '',
        500,
        0,
      )
      users.forEach((u) => ids.push(u.id))
    } catch (_) {}
    return ids
  }

  const POS_DEPTOS = ['COMERCIAL', 'FINANCEIRO', 'GERÊNCIA', 'ADMINISTRADOR']
  const FIN_DEPTOS = ['FINANCEIRO', 'GERÊNCIA', 'ADMINISTRADOR']

  try {
    // ---------- PÓS-VENDA ----------
    const cfgPos = loadConfig('pos_venda')
    if (cfgPos) {
      const alvo = addDaysISO(HOJE, -cfgPos.days)
      const orders = $app.findRecordsByFilter(
        'service_orders',
        "delivered_at != '' && delivered_at >= '" +
          alvo +
          " 00:00:00.000Z' && delivered_at < '" +
          alvo +
          " 23:59:59.999Z'",
        '',
        500,
        0,
      )
      if (orders.length > 0) {
        const comRetorno = Object.create(null)
        try {
          // Carrega crm_pos_venda em lotes de 100, processando cada lote antes de buscar o próximo
          const LOTE = 100
          for (let offset = 0; ; offset += LOTE) {
            const contatos = $app.findRecordsByFilter(
              'crm_pos_venda',
              'status != "CANCELADO"',
              '',
              LOTE,
              offset,
            )
            contatos.forEach((c) => {
              comRetorno[c.getString('service_order')] = true
            })
            if (contatos.length < LOTE) break
          }
        } catch (_) {}
        const pendentes = orders.filter((o) => !comRetorno[o.id])
        if (pendentes.length > 0) {
          const resumo =
            pendentes.length === 1
              ? 'A OS Nº ' +
                pendentes[0].getString('number') +
                ' ESTÁ AGUARDANDO CONTATO DE PÓS-VENDA.'
              : pendentes.length +
                ' ORDENS DE SERVIÇO ENTREGUES HÁ ' +
                cfgPos.days +
                ' DIAS ESTÃO AGUARDANDO CONTATO DE PÓS-VENDA.'
          notify(
            targetUsers(POS_DEPTOS),
            'PÓS-VENDA PENDENTE',
            resumo + ' VEJA AS MENSAGENS PRONTAS EM ENVIOS > PÓS-VENDA & COBRANÇA.',
            '/agentes/mensagens',
            'pos_' + HOJE,
          )
        }
      }
    }

    // ---------- FINANCEIRO: A VENCER ----------
    const cfgAVencer = loadConfig('financeiro_a_vencer')
    if (cfgAVencer) {
      const alvo = addDaysISO(HOJE, cfgAVencer.days)
      // Filtro de data: apenas o dia-alvo exato (janela lógica já existente, agora restrita via filtro)
      const titulos = $app.findRecordsByFilter(
        'finance_entries',
        "type = 'receivable' && status != 'pago' && due_date >= '" +
          alvo +
          " 00:00:00.000Z' && due_date < '" +
          alvo +
          " 23:59:59.999Z'",
        '',
        500,
        0,
      )
      if (titulos.length > 0) {
        const resumo =
          titulos.length + ' TÍTULO(S) A RECEBER VENCEM EM ' + cfgAVencer.days + ' DIA(S).'
        notify(
          targetUsers(FIN_DEPTOS),
          'CONTAS A VENCER',
          resumo + ' VEJA AS MENSAGENS PRONTAS EM ENVIOS > PÓS-VENDA & COBRANÇA.',
          '/agentes/mensagens',
          'avencer_' + HOJE,
        )
      }
    }

    // ---------- FINANCEIRO: VENCIDOS ----------
    const cfgVencido = loadConfig('financeiro_vencido')
    if (cfgVencido) {
      const limite = addDaysISO(HOJE, -cfgVencido.days)
      // Filtro de data: varre apenas o último ano (janela lógica de vencidos já existente, agora com limite superior)
      const inicioJanela = addDaysISO(HOJE, -365)
      const titulos = $app.findRecordsByFilter(
        'finance_entries',
        "type = 'receivable' && status != 'pago' && due_date < '" +
          limite +
          " 23:59:59.999Z' && due_date >= '" +
          inicioJanela +
          " 00:00:00.000Z'",
        '',
        500,
        0,
      )
      if (titulos.length > 0) {
        const resumo =
          titulos.length + ' TÍTULO(S) A RECEBER VENCIDO(S) HÁ ' + cfgVencido.days + '+ DIA(S).'
        notify(
          targetUsers(FIN_DEPTOS),
          'COBRANÇA PENDENTE',
          resumo + ' VEJA AS MENSAGENS PRONTAS EM ENVIOS > PÓS-VENDA & COBRANÇA.',
          '/agentes/mensagens',
          'vencido_' + HOJE,
        )
      }
    }
  } catch (e) {
    console.log('agent_mensagens_diarias erro: ' + e)
  }
})
