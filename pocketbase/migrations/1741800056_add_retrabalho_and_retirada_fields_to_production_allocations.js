migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')

    // 1. Atualizar valores permitidos do campo 'status' para incluir 'RETRABALHO'
    const statusField = col.fields.getByName('status')
    if (statusField) {
      statusField.values = [
        'PENDENTE',
        'EM PRODUÇÃO',
        'PRONTA',
        'ENTREGUE',
        'RETIRADO',
        'RETRABALHO',
      ]
    }

    // 2. Novo campo 'motivo_retrabalho' (texto)
    if (!col.fields.getByName('motivo_retrabalho')) {
      col.fields.addAt(
        col.fields.length,
        new TextField({
          name: 'motivo_retrabalho',
          required: false,
        }),
      )
    }

    // 3. Novo campo 'retirada' (select: 'NOSSO CARRO', 'CLIENTE')
    if (!col.fields.getByName('retirada')) {
      col.fields.addAt(
        col.fields.length,
        new SelectField({
          name: 'retirada',
          values: ['NOSSO CARRO', 'CLIENTE'],
          maxSelect: 1,
          required: false,
        }),
      )
    }

    // 4. Novo campo 'data_finalizacao' (texto ISO / data / hora)
    if (!col.fields.getByName('data_finalizacao')) {
      col.fields.addAt(
        col.fields.length,
        new TextField({
          name: 'data_finalizacao',
          required: false,
        }),
      )
    }

    // 5. Campos do portador (quando retirada for CLIENTE)
    if (!col.fields.getByName('portador_nome')) {
      col.fields.addAt(
        col.fields.length,
        new TextField({
          name: 'portador_nome',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('portador_cpf')) {
      col.fields.addAt(
        col.fields.length,
        new TextField({
          name: 'portador_cpf',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('portador_placa')) {
      col.fields.addAt(
        col.fields.length,
        new TextField({
          name: 'portador_placa',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('portador_qtd_pecas')) {
      col.fields.addAt(
        col.fields.length,
        new TextField({
          name: 'portador_qtd_pecas',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('retirada_tipo')) {
      col.fields.addAt(
        col.fields.length,
        new SelectField({
          name: 'retirada_tipo',
          values: ['TOTAL', 'PARCIAL'],
          maxSelect: 1,
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('retirada_parcial_info')) {
      col.fields.addAt(
        col.fields.length,
        new TextField({
          name: 'retirada_parcial_info',
          required: false,
        }),
      )
    }

    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('production_allocations')
      const fieldsToRemove = [
        'motivo_retrabalho',
        'retirada',
        'data_finalizacao',
        'portador_nome',
        'portador_cpf',
        'portador_placa',
        'portador_qtd_pecas',
        'retirada_tipo',
        'retirada_parcial_info',
      ]
      fieldsToRemove.forEach((fName) => {
        const f = col.fields.getByName(fName)
        if (f) col.fields.removeByName(fName)
      })
      app.save(col)
    } catch (_) {}
  },
)
