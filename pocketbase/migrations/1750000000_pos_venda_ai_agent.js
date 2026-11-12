/// <reference path="../pb_data/types.d.ts" />
/**
 * 1750000000_pos_venda_ai_agent.js
 * 1) Agente de IA nativo do Skip Cloud: "Assistente MRT (Pós-venda & Financeiro)"
 *    - Casos: (a) OS entregue há X dias sem retorno; (b) títulos a vencer em 3 dias;
 *             (c) títulos vencidos com dias de atraso.
 *    - Ferramentas somente de LEITURA sobre clientes / service_orders / service_proposals /
 *      finance_entries / banks. Nível 1: nunca dispara mensagem automática.
 * 2) Novo valor 'pos_venda_pendencia' no select `type` da coleção notifications
 *    (array literal COMPLETO — padrão do projeto: nunca slice+push em select).
 */
migrate(
  (app) => {
    // ---- 1) Enum de notifications (array literal completo) ----
    const notifications = app.findCollectionByNameOrId('notifications')
    notifications.fields
      .getByName('type')
      .set('values', [
        'proposal_viewed',
        'proposal_rated',
        'proposal_approved',
        'proposal_rejected',
        'proposal_sent_whatsapp',
        'proposal_sent_email',
        'order_sent_whatsapp',
        'order_sent_email',
        'system',
        'maintenance_request',
        'credit_analysis_requested',
        'pos_venda_pendencia',
      ])
    app.save(notifications)

    // ---- 2) Agente nativo persistente (com memória) ----
    try {
      $ai.agents.define(app, {
        slug: 'assistente-mrt',
        displayName: 'Assistente MRT (Pós-venda & Financeiro)',
        description:
          'Responde consultas e monta listas de pós-venda (OS entregue sem retorno) e cobrança financeira (títulos a vencer e vencidos) do ERP MRT Busmar. Somente leitura; o disparo de mensagens é sempre revisado por humano.',
        memory: true,
        systemPrompt: [
          'Você é o Assistente MRT do ERP MRT Busmar (corte e dobra de chapas), atendimento em português do Brasil.',
          'Você atende DOIS casos, e somente eles:',
          '1) PÓS-VENDA: listar OS entregues (campo delivered_at preenchido) há 7 dias ou mais, sem registro de retorno do cliente (sem contato em crm_pos_venda não cancelado), com nome do cliente, número da OS e data de entrega.',
          '2) COBRANÇA FINANCEIRA: listar títulos a receber (finance_entries type=receivable) a vencer nos próximos 3 dias e títulos vencidos com dias de atraso, com cliente, valor, vencimento, NF (invoice_number) e OS (order_number).',
          'Regras: use as ferramentas de consulta fornecidas (somente leitura) em vez de inventar dados; nunca envie mensagens automáticas — apenas monte listas e textos de mensagem para revisão humana; a assinatura sugerida nos textos deve conter APENAS o nome do remetente, nunca o cargo; tom cordial para atrasos de até 15 dias e formal acima de 15 dias; valores em reais com formato brasileiro; prazos fixos atuais: pós-venda = 7 dias após entrega, a vencer = 3 dias, cobrança a partir de 1 dia de atraso.',
        ].join('\n'),
        tools: {
          os_entregues_sem_retorno: (dias = 7) => {
            const limite = new Date()
            limite.setDate(limite.getDate() - Number(dias || 7))
            const iso = limite.toISOString().replace('T', ' ').substring(0, 10)
            const orders = app.findRecordsByFilter(
              'service_orders',
              "delivered_at != '' && delivered_at <= {:d}",
              '-delivered_at',
              200,
              0,
              { d: iso },
            )
            const comRetorno = {}
            const contatos = app.findRecordsByFilter(
              'crm_pos_venda',
              "status != 'CANCELADO'",
              '-created',
              500,
              0,
            )
            contatos.forEach((c) => {
              comRetorno[c.getString('service_order')] = true
            })
            return orders
              .filter((o) => !comRetorno[o.id])
              .map((o) => {
                const out = {
                  os: o.getString('number'),
                  entrega: o.getString('delivered_at'),
                  total: o.getFloat('total'),
                }
                try {
                  const cli = app.findRecordById('clients', o.getString('client'))
                  out.cliente = cli.getString('name')
                } catch (e) {
                  out.cliente = ''
                }
                return out
              })
          },
          titulos_a_vencer: (dias = 3) => {
            const hoje = new Date()
            const fim = new Date()
            fim.setDate(fim.getDate() + Number(dias || 3))
            const d1 = hoje.toISOString().replace('T', ' ').substring(0, 10)
            const d2 = fim.toISOString().replace('T', ' ').substring(0, 10)
            const rows = app.findRecordsByFilter(
              'finance_entries',
              "type = 'receivable' && status != 'pago' && due_date >= {:d1} && due_date <= {:d2}",
              'due_date',
              200,
              0,
              { d1: d1, d2: d2 },
            )
            return rows.map((r) => resumoTitulo(app, r))
          },
          titulos_vencidos: () => {
            const hoje = new Date().toISOString().replace('T', ' ').substring(0, 10)
            const rows = app.findRecordsByFilter(
              'finance_entries',
              "type = 'receivable' && status != 'pago' && due_date < {:d}",
              'due_date',
              200,
              0,
              { d: hoje },
            )
            return rows.map((r) => resumoTitulo(app, r))
          },
        },
      })
    } catch (err) {
      console.log('[migração assistente-mrt] agente já existia ou falha ao definir: ' + err)
    }
  },
  (app) => {
    // Revert: remove o valor novo e o agente
    try {
      const ag = $ai.agents.getByName('assistente-mrt')
      if (ag) $ai.agents.delete(app, ag)
    } catch (err) {
      console.log('[revert assistente-mrt] ' + err)
    }
    try {
      const notifications = app.findCollectionByNameOrId('notifications')
      notifications.fields
        .getByName('type')
        .set('values', [
          'proposal_viewed',
          'proposal_rated',
          'proposal_approved',
          'proposal_rejected',
          'proposal_sent_whatsapp',
          'proposal_sent_email',
          'order_sent_whatsapp',
          'order_sent_email',
          'system',
          'maintenance_request',
          'credit_analysis_requested',
        ])
      app.save(notifications)
    } catch (err) {
      console.log('[revert notifications.type] ' + err)
    }
  },
)

// Resumo padronizado de um título para as ferramentas do agente
function resumoTitulo(app, r) {
  const out = {
    descricao: r.getString('description'),
    valor: r.getFloat('amount'),
    vencimento: r.getString('due_date'),
    nf: r.getString('invoice_number'),
    os: r.getString('order_number'),
  }
  try {
    const cli = app.findRecordById('clients', r.getString('client'))
    out.cliente = cli.getString('name')
  } catch (e) {
    out.cliente = ''
  }
  const dias = Math.floor(
    (new Date().getTime() - new Date(r.getString('due_date') + 'T00:00:00').getTime()) / 86400000,
  )
  out.dias_de_atraso = dias > 0 ? dias : 0
  return out
}
