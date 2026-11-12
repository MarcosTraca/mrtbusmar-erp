/// <reference path="../pb_data/types.d.ts" />
/**
 * 1741800098_create_agent_config.js
 * Coleção agent_config: configuração editável do agente de Pós-venda & Cobrança Financeira.
 * Um registro por tipo (pos_venda / financeiro_a_vencer / financeiro_vencido):
 *   - label (texto exibido na tela de configuração)
 *   - days (número) — dias configuráveis (pós-venda: após entrega; a vencer: dias antes do vencimento; vencido: 1º dia de cobrança)
 *   - active (bool) — liga/desliga cada envio
 *   - templates (JSON) — lista de mensagens { id, nome, assunto, texto } com variáveis
 *     {NOME_CLIENTE} {VALOR} {VENCIMENTO} {NF} {OS} {CHAVE_PIX} {DIAS_ATRASO}
 */
migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('agent_config')
    } catch (_) {
      col = new Collection({
        name: 'agent_config',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: null,
        fields: [
          {
            name: 'tipo',
            type: 'select',
            maxSelect: 1,
            required: true,
            values: ['pos_venda', 'financeiro_a_vencer', 'financeiro_vencido'],
          },
          { name: 'label', type: 'text', required: true },
          { name: 'days', type: 'number', required: false, min: 0 },
          { name: 'active', type: 'bool' },
          { name: 'templates', type: 'json' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_agent_config_tipo ON agent_config (tipo)'],
      })
      app.save(col)
    }

    // Seed dos 3 tipos (idempotente)
    const seed = [
      {
        tipo: 'pos_venda',
        label: 'PÓS-VENDA — OS ENTREGUE SEM RETORNO',
        days: 7,
        active: true,
        templates: [
          {
            id: 'pos_venda_padrao',
            nome: 'PÓS-VENDA PADRÃO',
            assunto: 'Pós-venda — OS nº {OS}',
            texto:
              'Olá, {NOME_CLIENTE}! Tudo bem?\n\n' +
              'Aqui é {USUARIO}, da MRT Busmar. Estamos passando para saber como ficou o serviço da ordem nº {OS}, entregue em {VENCIMENTO}.\n\n' +
              'Seu retorno é muito importante para nós: ficou alguma dúvida, precisamos de algum ajuste ou está tudo certo?\n' +
              'Estamos à disposição para o que for necessário!\n\n' +
              '{USUARIO}',
          },
        ],
      },
      {
        tipo: 'financeiro_a_vencer',
        label: 'FINANCEIRO — AVISO DE VENCIMENTO',
        days: 3,
        active: true,
        templates: [
          {
            id: 'a_vencer_padrao',
            nome: 'LEMBRETE DE VENCIMENTO',
            assunto: 'Lembrete de vencimento{REF}',
            texto:
              'Olá, {NOME_CLIENTE}! Tudo bem?\n\n' +
              'Aqui é {USUARIO}, da MRT Busmar. Passando apenas para lembrar do título{REF} no valor de {VALOR}, com vencimento em {VENCIMENTO}.\n\n' +
              'Caso já esteja programado, por favor desconsidere esta mensagem.\n\n' +
              '{BLOCO_BANCARIO}\n\n' +
              '{USUARIO}',
          },
        ],
      },
      {
        tipo: 'financeiro_vencido',
        label: 'FINANCEIRO — COBRANÇA DE TÍTULOS VENCIDOS',
        days: 1,
        active: true,
        templates: [
          {
            id: 'vencido_cordial',
            nome: 'COBRANÇA CORDIAL (ATÉ 15 DIAS)',
            assunto: 'Cobrança{REF} — vencimento {VENCIMENTO}',
            texto:
              'Olá, {NOME_CLIENTE}! Tudo bem?\n\n' +
              'Aqui é {USUARIO}, da MRT Busmar. Verificamos em nosso controle que o título{REF} no valor de {VALOR}, com vencimento em {VENCIMENTO}, consta em aberto há {DIAS_ATRASO} dia(s).\n\n' +
              'Se o pagamento já foi realizado, por favor desconsidere esta mensagem — caso contrário, ficamos à disposição para ajudar na regularização.\n\n' +
              '{BLOCO_BANCARIO}\n\n' +
              '{USUARIO}',
          },
          {
            id: 'vencido_formal',
            nome: 'COBRANÇA FORMAL (ACIMA DE 15 DIAS)',
            assunto: 'Comunicado formal — título em atraso{REF}',
            texto:
              'Prezado(a) {NOME_CLIENTE},\n\n' +
              'Entramos em contato da MRT Busmar para formalizar a comunicação referente ao título{REF} no valor de {VALOR}, com vencimento em {VENCIMENTO} — atualmente com {DIAS_ATRASO} dias de atraso e pendente de regularização.\n\n' +
              'Solicitamos, por gentileza, a quitação ou a manifestação sobre o prazo de regularização no menor intervalo possível, a fim de evitarmos medidas adicionais de cobrança.\n\n' +
              '{BLOCO_BANCARIO}\n\n' +
              'Permanecemos à disposição.\n\n' +
              '{USUARIO}',
          },
        ],
      },
    ]

    seed.forEach((s) => {
      let existing
      try {
        existing = app.findFirstRecordByFilter('agent_config', "tipo = '" + s.tipo + "'")
      } catch (_) {}
      if (existing) return
      const rec = new Record(col)
      rec.set('tipo', s.tipo)
      rec.set('label', s.label)
      rec.set('days', s.days)
      rec.set('active', s.active)
      rec.set('templates', JSON.stringify(s.templates))
      app.save(rec)
    })
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('agent_config')
      app.delete(col)
    } catch (_) {}
  },
)
