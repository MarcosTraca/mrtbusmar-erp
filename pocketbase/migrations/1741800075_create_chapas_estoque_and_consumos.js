/// <reference path="../pb_data/types.d.ts" />

// Cria as coleções para o Nível 1 do Controle de Estoque de Chapas:
// 1. chapas_estoque:
//    - material, espessura, dimensao_padrao, comprimento_mm, largura_mm,
//      quantidade_chapas, peso_especifico, area_total_m2, area_consumida_m2,
//      saldo_aproveitavel_m2, peso_total_kg, peso_consumido_kg, peso_saldo_kg,
//      status ('inteira', 'parcial', 'consumida'), item_id, localizacao, notes
// 2. chapas_consumos:
//    - chapa (id da chapa), os_number, os_id, proposal_number, item_name,
//      quantidade_pecas, comprimento_mm, largura_mm, area_pecas_m2, perda_m2,
//      area_consumida_m2, peso_consumido_kg, tipo ('AUTOMATICO_OS', 'MANUAL', 'BAIXA_TOTAL_CHAPA'),
//      data, observacao, origem_status ('vinculada', 'sem_origem')

migrate(
  (app) => {
    // 1. chapas_estoque
    try {
      app.findCollectionByNameOrId('chapas_estoque')
    } catch (_) {
      const col = new Collection({
        name: 'chapas_estoque',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'material', type: 'text', required: true },
          { name: 'espessura', type: 'number', required: true },
          { name: 'dimensao_padrao', type: 'text' },
          { name: 'comprimento_mm', type: 'number', required: true },
          { name: 'largura_mm', type: 'number', required: true },
          { name: 'quantidade_chapas', type: 'number' },
          { name: 'peso_especifico', type: 'number' },
          { name: 'area_total_m2', type: 'number' },
          { name: 'area_consumida_m2', type: 'number' },
          { name: 'saldo_aproveitavel_m2', type: 'number' },
          { name: 'peso_total_kg', type: 'number' },
          { name: 'peso_consumido_kg', type: 'number' },
          { name: 'peso_saldo_kg', type: 'number' },
          { name: 'status', type: 'text' },
          { name: 'item_id', type: 'text' },
          { name: 'localizacao', type: 'text' },
          { name: 'notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_chapas_material ON chapas_estoque (material)',
          'CREATE INDEX idx_chapas_espessura ON chapas_estoque (espessura)',
          'CREATE INDEX idx_chapas_status ON chapas_estoque (status)',
        ],
      })
      app.save(col)
    }

    // 2. chapas_consumos
    try {
      app.findCollectionByNameOrId('chapas_consumos')
    } catch (_) {
      const col = new Collection({
        name: 'chapas_consumos',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'chapa', type: 'text' },
          { name: 'os_number', type: 'text' },
          { name: 'os_id', type: 'text' },
          { name: 'proposal_number', type: 'text' },
          { name: 'item_name', type: 'text' },
          { name: 'quantidade_pecas', type: 'number' },
          { name: 'comprimento_mm', type: 'number' },
          { name: 'largura_mm', type: 'number' },
          { name: 'area_pecas_m2', type: 'number' },
          { name: 'perda_m2', type: 'number' },
          { name: 'area_consumida_m2', type: 'number' },
          { name: 'peso_consumido_kg', type: 'number' },
          { name: 'tipo', type: 'text' },
          { name: 'data', type: 'date' },
          { name: 'observacao', type: 'text' },
          { name: 'origem_status', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_consumos_chapa ON chapas_consumos (chapa)',
          'CREATE INDEX idx_consumos_os ON chapas_consumos (os_number)',
          'CREATE INDEX idx_consumos_data ON chapas_consumos (data)',
        ],
      })
      app.save(col)
    }

    // 3. Adicionar campos opcionais em items para dimensões e saldo se for chapa
    try {
      const itemsCol = app.findCollectionByNameOrId('items')
      const existing = itemsCol.fields.map((f) => f.name)
      const toAdd = [
        { name: 'comprimento_mm', type: 'number' },
        { name: 'largura_mm', type: 'number' },
        { name: 'espessura_mm', type: 'number' },
        { name: 'dimensao_padrao', type: 'text' },
        { name: 'area_total_m2', type: 'number' },
        { name: 'area_consumida_m2', type: 'number' },
        { name: 'saldo_aproveitavel_m2', type: 'number' },
        { name: 'is_chapa', type: 'bool' },
      ]
      let changed = false
      for (const f of toAdd) {
        if (!existing.includes(f.name)) {
          itemsCol.fields.add(new Field(f))
          changed = true
        }
      }
      if (changed) app.save(itemsCol)
    } catch (_) {}
  },
  (app) => {
    try {
      const c1 = app.findCollectionByNameOrId('chapas_consumos')
      app.delete(c1)
    } catch (_) {}
    try {
      const c2 = app.findCollectionByNameOrId('chapas_estoque')
      app.delete(c2)
    } catch (_) {}
  },
)
