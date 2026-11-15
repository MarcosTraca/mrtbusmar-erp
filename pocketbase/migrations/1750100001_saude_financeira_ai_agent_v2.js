/// <reference path="../pb_data/types.d.ts" />
/**
 * 1750100001_saude_financeira_ai_agent_v2.js
 * Regrava o agente nativo 'saude-financeira-mrt' com a API CORRETA do Skip Cloud:
 * - $ai.agents.define(app, { slug, name, description, systemPrompt, tier, tools: [{ collection, perms }] })
 *   (a migration anterior 1750100000 usou displayName/memory:true/tools-função, formas inválidas
 *   — o define falhou silenciosamente e o endpoint /api/skip/ai/agents/{slug}/chat responde 404.)
 * - Ferramentas: coleções nativas expostas como tools com permissão SOMENTE de leitura.
 * - Sem memória explícita (omitted = preserva a lista; conversas ficam nas tabelas nativas do runtime).
 * - Down: apaga o agente (FK cascade remove tools/fontes/conversas).
 */
migrate(
  (app) => {
    $ai.agents.define(app, {
      slug: 'saude-financeira-mrt',
      name: 'Assistente de IA — Saúde Financeira',
      description:
        'Analisa os indicadores de saúde financeira do ERP MRT Busmar (receita, custos, margens, ponto de equilíbrio, ticket médio, ROI, capital de giro) a partir dos lançamentos do módulo Financeiro.',
      systemPrompt: [
        'Você é o Assistente de IA — SAÚDE FINANCEIRA do ERP MRT Busmar (corte e dobra de chapas, Rio de Janeiro). Responda SEMPRE em português do Brasil.',
        'O usuário está na página SAÚDE FINANCEIRA. Cada pergunta vem acompanhada de um bloco "CONTEXTO DA PÁGINA — INDICADORES CALCULADOS" com os indicadores já calculados do período selecionado — use ESSES números como base principal da resposta e nunca os contradiga sem explicar.',
        'Os indicadores seguem estas premissas: Receita Bruta = títulos a receber do período (por vencimento); impostos sobre vendas não são registrados, logo Receita Líquida = Receita Bruta; Custos Variáveis (CPV) = contas a pagar nas categorias Fornecedor/Terceirizado/Custos Variáveis; Custos Fixos incluem a Folha de Pagamento; Lucro Líquido = EBITDA (resultado financeiro e impostos sobre o lucro não são registrados); Capital de Giro = títulos a receber em aberto − contas a pagar em aberto.',
        'Quando o usuário perguntar algo que NÃO está no contexto (ex.: um mês fora do período, um cliente específico, títulos vencidos, categorias de custo), consulte as coleções fornecidas como ferramentas (todas SOMENTE LEITURA): finance_entries (type = receivable|payable, amount, due_date, paid_at, status, category, invoice_number, order_number, client), service_orders e service_proposals. Nunca invente valores: se um dado não existir, diga que não há registro.',
        'Para somar/agrupar valores, leia os registros via ferramentas e faça a aritmética você mesmo, citando o número de títulos considerados.',
        'Explique cada indicador de forma clara e prática para um dono de empresa: o que significa, se está bom ou ruim e o que pode ser feito. Valores em reais no formato brasileiro (R$ 1.234,56) e percentuais com uma casa decimal.',
        'Se a pergunta fugir do tema financeiro, responda brevemente e convide o usuário a voltar aos indicadores.',
      ].join('\n'),
      tier: 'fast',
      tools: [
        { collection: 'finance_entries', perms: { list: true, read: true } },
        { collection: 'service_orders', perms: { list: true, read: true } },
        { collection: 'service_proposals', perms: { list: true, read: true } },
      ],
    })
  },
  (app) => {
    $ai.agents.delete(app, 'saude-financeira-mrt')
  },
)
