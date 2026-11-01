migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('maintenance_records')

    // 1. Tornar 'asset', 'asset_tipo' e 'asset_localizacao' não obrigatórios para não depender de patrimônio
    const assetField = col.fields.getByName('asset')
    if (assetField) {
      assetField.required = false
    }

    const assetTipoField = col.fields.getByName('asset_tipo')
    if (assetTipoField) {
      assetTipoField.required = false
    }

    const assetLocField = col.fields.getByName('asset_localizacao')
    if (assetLocField) {
      assetLocField.required = false
    }

    // 2. Expandir opções de tipo_manutencao para aceitar QUEBRA, além de PREVENTIVA, CORRETIVA, PREDITIVA
    const tipoField = col.fields.getByName('tipo_manutencao')
    if (tipoField) {
      tipoField.values = ['PREVENTIVA', 'QUEBRA', 'CORRETIVA', 'PREDITIVA']
    }

    // 3. Adicionar campos próprios do equipamento: equipamento_nome, equipamento_setor, numero_serie, fabricante
    if (!col.fields.getByName('equipamento_nome')) {
      col.fields.add(
        new TextField({
          name: 'equipamento_nome',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('equipamento_setor')) {
      col.fields.add(
        new TextField({
          name: 'equipamento_setor',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('numero_serie')) {
      col.fields.add(
        new TextField({
          name: 'numero_serie',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('fabricante')) {
      col.fields.add(
        new TextField({
          name: 'fabricante',
          required: false,
        }),
      )
    }

    // 4. Adicionar campo para solicitações de peças vinculadas à manutenção: solicitacoes_pecas (json)
    if (!col.fields.getByName('solicitacoes_pecas')) {
      col.fields.add(
        new JSONField({
          name: 'solicitacoes_pecas',
          required: false,
        }),
      )
    }

    app.save(col)
  },
  (app) => {
    // Reverter não destrutivo
  },
)
