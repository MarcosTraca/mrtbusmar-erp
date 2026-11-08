/// <reference path="../pb_data/types.d.ts" />

// Campos novos na tabela_precos para o cálculo automático do PREÇO DE VENDA:
//   - transporte_v           : TRANSPORTE (R$) por material
//   - comissao_vendedor_pct  : COMISSÃO VENDEDOR (%)
//   - custos_fx_vr_pct       : CUSTOS FX & VR (%) — autopreenchido do módulo
//                              CUSTOS FIXOS E VARIÁVEIS (custos_config), editável
// Apenas ESTRUTURA, idempotente: nenhum valor é gravado pela migração.
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('tabela_precos')
    const fields = [
      { name: 'transporte_v', type: 'number' },
      { name: 'comissao_vendedor_pct', type: 'number' },
      { name: 'custos_fx_vr_pct', type: 'number' },
    ]
    const existing = collection.fields.map((f) => f.name)
    let changed = false
    for (const field of fields) {
      if (existing.includes(field.name)) continue
      collection.fields.add(new Field(field))
      changed = true
    }
    if (changed) app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('tabela_precos')
      const names = ['transporte_v', 'comissao_vendedor_pct', 'custos_fx_vr_pct']
      collection.fields = collection.fields.filter((f) => !names.includes(f.name))
      app.save(collection)
    } catch (_) {}
  },
)
