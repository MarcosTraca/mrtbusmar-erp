// 0.0.1302 — Permissão individual para o cartão MATERIAL FINALIZADO na central /envios.
// Adiciona o valor 'envio_material_finalizado' ao select `item` da coleção
// send_permissions (mesma coleção das demais permissões de envio — nenhum campo novo,
// nenhuma regra nova). Ausência de registro continua = LIBERADO (default true).
//
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('send_permissions')
    const field = col.fields.getByName('item')
    if (!field) {
      throw new Error('send_permissions: campo item não encontrado')
    }
    let values = (field.values || []).slice()
    if (!values.includes('envio_material_finalizado')) {
      values.push('envio_material_finalizado')
      field.values = values
      app.save(col)
      console.log('send_permissions.item: valor envio_material_finalizado garantido no select')
    }
  },
  (app) => {
    // down: remove o valor do select (registros que o usam são removidos antes)
    try {
      const rows = app.findRecordsByFilter(
        'send_permissions',
        "item = 'envio_material_finalizado'",
        '',
        0,
        0,
      )
      rows.forEach((rec) => {
        app.delete(rec)
      })
      const col = app.findCollectionByNameOrId('send_permissions')
      const field = col.fields.getByName('item')
      if (field) {
        field.values = (field.values || []).filter((v) => v !== 'envio_material_finalizado')
        app.save(col)
        console.log('send_permissions.item: valor envio_material_finalizado removido do select')
      }
    } catch (err) {
      console.log('send_permissions.item: aviso ao reverter: ' + err)
    }
  },
)
