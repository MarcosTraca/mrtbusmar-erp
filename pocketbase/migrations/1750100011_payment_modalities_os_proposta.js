// [0.0.771] Lista COMPLETA das formas de quitação da OS (payment_modalities) nas
// coleções service_orders e service_proposals — espelho multi-valor de payment_modality
// (que continua gravando só a 1ª forma, para compatibilidade). Campo JSON: as formas
// vêm do cadastro de condições (formas_selecionadas / formas_avista / formas_faturado)
// e podem ser texto livre do usuário — um select multi exigiria options fechadas e
// quebraria a cada forma nova cadastrada.
migrate(
  (app) => {
    try {
      const ordCol = app.findCollectionByNameOrId('service_orders')
      if (!ordCol.fields.getByName('payment_modalities')) {
        ordCol.fields.add(new JSONField({ name: 'payment_modalities', required: false }))
        app.save(ordCol)
      }
    } catch (e) {
      console.log('Erro ao atualizar service_orders na migracao 1750100011:', e)
    }

    try {
      const propCol = app.findCollectionByNameOrId('service_proposals')
      if (!propCol.fields.getByName('payment_modalities')) {
        propCol.fields.add(new JSONField({ name: 'payment_modalities', required: false }))
        app.save(propCol)
      }
    } catch (e) {
      console.log('Erro ao atualizar service_proposals na migracao 1750100011:', e)
    }
  },
  (app) => {
    try {
      const ordCol = app.findCollectionByNameOrId('service_orders')
      const f = ordCol.fields.getByName('payment_modalities')
      if (f) {
        ordCol.fields.remove(f)
        app.save(ordCol)
      }
    } catch (_) {}

    try {
      const propCol = app.findCollectionByNameOrId('service_proposals')
      const f = propCol.fields.getByName('payment_modalities')
      if (f) {
        propCol.fields.remove(f)
        app.save(propCol)
      }
    } catch (_) {}
  },
)
