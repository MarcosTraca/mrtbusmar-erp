/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const tiposAtivo = [
      'CARRO',
      'MAQUINA OPERACIONAL',
      'IMÓVEL',
      'IMPRESSORA',
      'COMPUTADOR',
      'FERRAMENTAS',
      'OUTROS',
    ]

    // 1. Atualizar campo 'tipo' em patrimonio_assets
    try {
      const patrimonioCol = app.findCollectionByNameOrId('patrimonio_assets')
      const tipoField = patrimonioCol.fields.getByName('tipo')
      if (tipoField) {
        tipoField.values = tiposAtivo
        tipoField.maxSelect = 1
        app.save(patrimonioCol)
      }
    } catch (e) {
      console.log('Erro ao atualizar campo tipo em patrimonio_assets:', e)
      throw e
    }

    // 2. Atualizar campo 'asset_tipo' em maintenance_records
    try {
      const maintenanceCol = app.findCollectionByNameOrId('maintenance_records')
      const assetTipoField = maintenanceCol.fields.getByName('asset_tipo')
      if (assetTipoField) {
        assetTipoField.values = tiposAtivo
        assetTipoField.maxSelect = 1
        app.save(maintenanceCol)
      }
    } catch (e) {
      console.log('Erro ao atualizar campo asset_tipo em maintenance_records:', e)
      throw e
    }
  },
  (app) => {
    const tiposOriginais = ['CARRO', 'MAQUINA OPERACIONAL', 'IMÓVEL']

    try {
      const patrimonioCol = app.findCollectionByNameOrId('patrimonio_assets')
      const tipoField = patrimonioCol.fields.getByName('tipo')
      if (tipoField) {
        tipoField.values = tiposOriginais
        app.save(patrimonioCol)
      }
    } catch (_) {}

    try {
      const maintenanceCol = app.findCollectionByNameOrId('maintenance_records')
      const assetTipoField = maintenanceCol.fields.getByName('asset_tipo')
      if (assetTipoField) {
        assetTipoField.values = tiposOriginais
        app.save(maintenanceCol)
      }
    } catch (_) {}
  },
)
