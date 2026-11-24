/// <reference path="../_pb_migrations_types.d.ts" />
// [0.0.942] OS 7/26 — 3 parcelas no contas a receber em vez de 2.
// Causa raiz: o reconcile (syncReceivablesFromServiceOrder) tenta deletar a parcela
// excedente/duplicada, mas o PocketBase bloqueia o DELETE com 400
// "record is not part of a required relation reference": finance_history.entry_id é
// relação REQUIRED para finance_entries, e todo título tem registros de histórico.
// O erro era engolido pelo catch vazio. Fix: cascadeDelete na relação — ao deletar o
// título, os registros de histórico dele são removidos junto (histórico é acessório
// do lançamento; a coleção não tem delete rule, então o delete client-side do
// finance_history nunca seria possível).
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('finance_history')
    const field = col.fields.getByName('entry_id')
    if (field) {
      // set via index para preservar o tipo RelationField
      const idx = col.fields.indexOf(field)
      const rel = new RelationField({
        name: 'entry_id',
        collectionId: app.findCollectionByNameOrId('finance_entries').id,
        required: true,
        cascadeDelete: true,
        maxSelect: 1,
      })
      col.fields[idx] = rel
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('finance_history')
    const field = col.fields.getByName('entry_id')
    if (field) {
      const idx = col.fields.indexOf(field)
      const rel = new RelationField({
        name: 'entry_id',
        collectionId: app.findCollectionByNameOrId('finance_entries').id,
        required: true,
        cascadeDelete: false,
        maxSelect: 1,
      })
      col.fields[idx] = rel
      app.save(col)
    }
  },
)
