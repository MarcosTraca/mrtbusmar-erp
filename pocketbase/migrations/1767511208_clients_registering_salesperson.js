/// <reference path="../pb_data/types.d.ts" />
/**
 * v0.0.1307 — VENDEDOR CADASTRADOR no cliente (vendedor cadastrador × vendedor responsável).
 *
 * 1. Novo campo `registering_salesperson` (relation -> sellers) em clients:
 *    gravado AUTOMATICAMENTE no momento do cadastro (quem criou o registro) e que
 *    NUNCA muda depois. O vendedor responsável continua sendo o campo `seller` existente.
 *
 * 2. Backfill dos cadastros antigos: quem NÃO tiver cadastrador gravado recebe o
 *    vendedor responsável atual (`seller`) como cadastrador — para nunca ficar vazio.
 *    Registros sem vendedor nenhum continuam vazios.
 *
 * hasField testa valor null — no Goja, fields.getByName NÃO lança quando o campo
 * não existe (padrão da 1767400000 / 1767280002). Filtro por interpolação direta
 * (bind params não resolvem em hooks Goja).
 */
migrate(
  (app) => {
    const hasField = (c, name) => {
      let f = null
      try {
        f = c.fields.getByName(name)
      } catch (_) {
        f = null
      }
      return f !== null && f !== undefined
    }

    const clients = app.findCollectionByNameOrId('clients')
    let dirty = false
    if (!hasField(clients, 'registering_salesperson')) {
      clients.fields.add(
        new RelationField({
          name: 'registering_salesperson',
          collectionId: app.findCollectionByNameOrId('sellers').id,
          maxSelect: 1,
          required: false,
          cascadeDelete: false,
        }),
      )
      app.save(clients)
      dirty = true
    }

    // Backfill: cadastrador vazio -> recebe o vendedor responsável atual.
    // Interpolação direta (bind params não resolvem no Goja).
    let backfilled = 0
    try {
      const records = app.findRecordsByFilter(
        'clients',
        "registering_salesperson = '' && seller != ''",
        '-created',
        0,
        0,
      )
      for (const rec of records) {
        const sellerId = rec.getString('seller')
        if (!sellerId) continue
        rec.set('registering_salesperson', sellerId)
        app.save(rec)
        backfilled++
      }
      if (backfilled > 0) {
        console.log(
          '[0.0.1307] clients: cadastrador backfillado com o vendedor responsável em ' +
            backfilled +
            ' registros',
        )
      }
    } catch (err) {
      console.warn('[0.0.1307] clients: backfill do cadastrador falhou: ' + err)
      if (dirty) throw err
    }
  },
  (app) => {
    try {
      const clients = app.findCollectionByNameOrId('clients')
      let f = null
      try {
        f = clients.fields.getByName('registering_salesperson')
      } catch (_) {
        f = null
      }
      if (f !== null && f !== undefined) {
        clients.fields.removeByName('registering_salesperson')
        app.save(clients)
      }
    } catch (_) {}
  },
)
