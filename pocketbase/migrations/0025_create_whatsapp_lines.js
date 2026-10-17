migrate(
  (app) => {
    let whatsappLinesCol
    try {
      whatsappLinesCol = app.findCollectionByNameOrId('whatsapp_lines')
    } catch (_) {
      whatsappLinesCol = new Collection({
        name: 'whatsapp_lines',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          {
            name: 'department',
            type: 'select',
            required: true,
            values: ['vendas', 'financeiro'],
            maxSelect: 1,
          },
          { name: 'label', type: 'text', required: true },
          { name: 'number', type: 'text', required: true },
          { name: 'is_active', type: 'bool' },
          { name: 'responsible_name', type: 'text' },
          {
            name: 'gateway_provider',
            type: 'select',
            values: ['manual_link', 'z_api', 'evolution_api', 'meta_cloud'],
            maxSelect: 1,
          },
          { name: 'gateway_endpoint', type: 'text' },
          { name: 'gateway_token', type: 'text' },
          { name: 'notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_whatsapp_lines_dept ON whatsapp_lines (department)',
          'CREATE INDEX idx_whatsapp_lines_active ON whatsapp_lines (is_active)',
        ],
      })
      app.save(whatsappLinesCol)
    }

    // Seed default lines if not present
    try {
      app.findFirstRecordByData('whatsapp_lines', 'department', 'vendas')
    } catch (_) {
      const recVendas = new Record(whatsappLinesCol)
      recVendas.set('department', 'vendas')
      recVendas.set('label', 'Depto. de Vendas & Comercial')
      recVendas.set('number', '21979930116')
      recVendas.set('is_active', true)
      recVendas.set('responsible_name', 'Equipe Comercial')
      recVendas.set('gateway_provider', 'manual_link')
      recVendas.set(
        'notes',
        'Linha principal utilizada para envio de orçamentos, propostas de serviço e ordens de serviço.',
      )
      app.save(recVendas)
    }

    try {
      app.findFirstRecordByData('whatsapp_lines', 'department', 'financeiro')
    } catch (_) {
      const recFinanceiro = new Record(whatsappLinesCol)
      recFinanceiro.set('department', 'financeiro')
      recFinanceiro.set('label', 'Depto. Financeiro & Cobrança')
      recFinanceiro.set('number', '21979930116')
      recFinanceiro.set('is_active', true)
      recFinanceiro.set('responsible_name', 'Equipe Financeira')
      recFinanceiro.set('gateway_provider', 'manual_link')
      recFinanceiro.set(
        'notes',
        'Linha principal para cobranças, envio de boletos, comprovantes fiscais e anexos financeiros.',
      )
      app.save(recFinanceiro)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('whatsapp_lines')
      app.delete(col)
    } catch (_) {}
  },
)
