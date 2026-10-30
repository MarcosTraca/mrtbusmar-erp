migrate(
  (app) => {
    // 1. service_proposals
    try {
      const propCol = app.findCollectionByNameOrId('service_proposals')
      let propModified = false

      if (!propCol.fields.getByName('payment_modality')) {
        propCol.fields.add(
          new TextField({
            name: 'payment_modality',
            required: false,
          }),
        )
        propModified = true
      }

      if (!propCol.fields.getByName('card_brand')) {
        propCol.fields.add(
          new TextField({
            name: 'card_brand',
            required: false,
          }),
        )
        propModified = true
      }

      if (propModified) {
        app.save(propCol)
      }
    } catch (e) {
      console.log('Erro ao atualizar service_proposals na migracao 1741800045:', e)
    }

    // 2. service_orders
    try {
      const ordCol = app.findCollectionByNameOrId('service_orders')
      let ordModified = false

      if (!ordCol.fields.getByName('payment_modality')) {
        ordCol.fields.add(
          new TextField({
            name: 'payment_modality',
            required: false,
          }),
        )
        ordModified = true
      }

      if (!ordCol.fields.getByName('card_brand')) {
        ordCol.fields.add(
          new TextField({
            name: 'card_brand',
            required: false,
          }),
        )
        ordModified = true
      }

      if (ordModified) {
        app.save(ordCol)
      }
    } catch (e) {
      console.log('Erro ao atualizar service_orders na migracao 1741800045:', e)
    }
  },
  (app) => {
    try {
      const propCol = app.findCollectionByNameOrId('service_proposals')
      let propModified = false
      const p1 = propCol.fields.getByName('payment_modality')
      if (p1) {
        propCol.fields.remove(p1)
        propModified = true
      }
      const p2 = propCol.fields.getByName('card_brand')
      if (p2) {
        propCol.fields.remove(p2)
        propModified = true
      }
      if (propModified) {
        app.save(propCol)
      }
    } catch (_) {}

    try {
      const ordCol = app.findCollectionByNameOrId('service_orders')
      let ordModified = false
      const o1 = ordCol.fields.getByName('payment_modality')
      if (o1) {
        ordCol.fields.remove(o1)
        ordModified = true
      }
      const o2 = ordCol.fields.getByName('card_brand')
      if (o2) {
        ordCol.fields.remove(o2)
        ordModified = true
      }
      if (ordModified) {
        app.save(ordCol)
      }
    } catch (_) {}
  },
)
