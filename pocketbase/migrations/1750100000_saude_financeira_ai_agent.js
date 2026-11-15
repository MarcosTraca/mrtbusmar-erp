/// <reference path="../pb_data/types.d.ts" />
/**
 * 1750100000_saude_financeira_ai_agent.js
 * Agente nativo de IA do Skip Cloud: "Assistente Saúde Financeira MRT"
 * - Conversa sobre os indicadores do módulo SAÚDE FINANCEIRA.
 * - Ferramentas somente de LEITURA sobre finance_entries, clients e payment_methods.
 * - Memória persistente (memory: true) para manter o histórico da conversa.
 */
migrate(
  (app) => {
    try {
      $ai.agents.define(app, {
        slug: 'saude-financeira-mrt',
        displayName: 'Assistente Saúde Financeira MRT',
        description:
          'Responde perguntas sobre os indicadores de saúde financeira do ERP MRT Busmar (lucros, margens, markup, ponto de equilíbrio, ticket médio, ROI, capital de giro) com base nos lançamentos do módulo Financeiro.',
        memory: true,
        systemPrompt: [
          'Você é o Assistente de SAÚDE FINANCEIRA do ERP MRT Busmar (corte e dobra de chapas, Rio de Janeiro). Responda SEMPRE em português do Brasil.',
          'O usuário está na página SAÚDE FINANCEIRA, que calcula indicadores a partir dos lançamentos do módulo Financeiro (coleção finance_entries). A pergunta do usuário vem acompanhada de um bloco "CONTEXTO DA PÁGINA" com os indicadores já calculados do período selecionado — use ESSES números como base principal da resposta.',
          'Quando o usuário perguntar sobre algo que NÃO está no contexto (ex.: um mês específico fora do período, um cliente específico, títulos vencidos), use as ferramentas de consulta fornecidas (somente leitura) — nunca invente dados.',
          'Explique os indicadores de forma clara e prática para um dono de empresa: o que significa, se está bom ou ruim e o que pode ser feito. Cite valores em reais com formato brasileiro (R$ 1.234,56) e percentuais com uma casa decimal.',
          'Premissas do cálculo (repasse ao usuário quando relevante): Receita Bruta = títulos a receber do período; impostos sobre vendas não são registrados, então Receita Líquida = Receita Bruta; Custos Variáveis (CPV) = contas a pagar nas categorias Fornecedor/Terceirizado/Custos Variáveis; Custos Fixos incluem a Folha de Pagamento; Lucro Líquido = EBITDA (resultado financeiro e impostos sobre o lucro não são registrados); Capital de Giro = títulos a receber em aberto − contas a pagar em aberto.',
          'Se a pergunta fugir do tema financeiro, responda brevemente e convide o usuário a voltar aos indicadores.',
        ].join('\n'),
        tools: {
          // Resumo mensal do Financeiro (receita, custos e resultado por mês, últimos 12 meses)
          resumo_mensal: () => {
            const now = new Date()
            const start = new Date(now.getFullYear(), now.getMonth() - 11, 1)
            const d1 = start.toISOString().replace('T', ' ').substring(0, 10)
            const rows = app.findRecordsByFilter(
              'finance_entries',
              'due_date >= {:d1}',
              'due_date',
              5000,
              0,
              { d1: d1 },
            )
            const meses = {}
            rows.forEach((r) => {
              const due = r.getString('due_date')
              if (!due) return
              const key = due.substring(0, 7)
              if (!meses[key]) meses[key] = { mes: key, receita: 0, custos: 0 }
              const type = r.getString('type')
              const amount = r.getFloat('amount')
              if (type === 'receivable') meses[key].receita += amount
              else meses[key].custos += amount
            })
            return Object.keys(meses)
              .sort()
              .map((k) => {
                const m = meses[k]
                return {
                  mes: k,
                  receita: m.receita,
                  custos: m.custos,
                  resultado: m.receita - m.custos,
                }
              })
          },
          // Títulos a receber em aberto (opcionalmente vencidos), com cliente e OS
          titulos_a_receber_abertos: (somenteVencidos = false, limite = 50) => {
            const hoje = new Date().toISOString().replace('T', ' ').substring(0, 10)
            const filtro = somenteVencidos
              ? "type = 'receivable' && paid_at = '' && due_date < {:hoje}"
              : "type = 'receivable' && paid_at = ''"
            const rows = app.findRecordsByFilter(
              'finance_entries',
              filtro,
              'due_date',
              Math.min(Number(limite) || 50, 200),
              0,
              { hoje: hoje },
            )
            return rows.map((r) => {
              const out = {
                descricao: r.getString('description'),
                valor: r.getFloat('amount'),
                vencimento: r.getString('due_date'),
                nf: r.getString('invoice_number'),
                os: r.getString('order_number'),
                categoria: r.getString('category'),
              }
              try {
                const cli = app.findRecordById('clients', r.getString('client'))
                out.cliente = cli.getString('name')
              } catch (e) {
                out.cliente = ''
              }
              return out
            })
          },
          // Contas a pagar em aberto por categoria
          contas_a_pagar_abertas: (categoria = '', limite = 50) => {
            let filtro = "type = 'payable' && paid_at = ''"
            const cat = String(categoria || '').trim()
            if (cat) filtro += " && category = '" + cat.replace(/'/g, '') + "'"
            const rows = app.findRecordsByFilter(
              'finance_entries',
              filtro,
              '-amount',
              Math.min(Number(limite) || 50, 200),
              0,
            )
            const porCategoria = {}
            const lista = rows.map((r) => {
              const c = r.getString('category') || 'Outros'
              porCategoria[c] = (porCategoria[c] || 0) + r.getFloat('amount')
              return {
                descricao: r.getString('description'),
                categoria: c,
                valor: r.getFloat('amount'),
                vencimento: r.getString('due_date'),
              }
            })
            return { total_por_categoria: porCategoria, titulos: lista }
          },
          // Faturamento por cliente no período informado (default: últimos 12 meses)
          receita_por_cliente: (dataInicial = '', dataFinal = '') => {
            const now = new Date()
            const start = new Date(now.getFullYear(), now.getMonth() - 11, 1)
            const d1 =
              String(dataInicial || '').trim() ||
              start.toISOString().replace('T', ' ').substring(0, 10)
            const d2 =
              String(dataFinal || '').trim() || now.toISOString().replace('T', ' ').substring(0, 10)
            const rows = app.findRecordsByFilter(
              'finance_entries',
              "type = 'receivable' && due_date >= {:d1} && due_date <= {:d2}",
              '-amount',
              5000,
              0,
              { d1: d1, d2: d2 },
            )
            const porCliente = {}
            rows.forEach((r) => {
              const cid = r.getString('client')
              const key = cid || '(sem cliente)'
              if (!porCliente[key]) porCliente[key] = { cliente: key, total: 0, titulos: 0 }
              porCliente[key].total += r.getFloat('amount')
              porCliente[key].titulos += 1
              try {
                const cli = app.findRecordById('clients', cid)
                porCliente[key].cliente = cli.getString('name')
              } catch (e) {
                /* mantém id */
              }
            })
            return Object.values(porCliente)
              .sort((a, b) => b.total - a.total)
              .slice(0, 30)
          },
        },
      })
    } catch (err) {
      console.log('[migração saude-financeira-mrt] agente já existia ou falha ao definir: ' + err)
    }
  },
  (app) => {
    try {
      const ag = $ai.agents.getByName('saude-financeira-mrt')
      if (ag) $ai.agents.delete(app, ag)
    } catch (err) {
      console.log('[revert saude-financeira-mrt] ' + err)
    }
  },
)
