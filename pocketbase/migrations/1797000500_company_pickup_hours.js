/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1353 — Horários no cadastro da empresa (fonte dos envios).
 *
 * 1) Novo campo texto `pickup_hours` (max 500) na coleção `company_profile`:
 *    "Horário de entrega/retirada de mercadoria", editável em Minha Empresa e
 *    usado como fonte dos blocos de horário das mensagens de PS/OS.
 * 2) Seed IDEMPOTENTE dos dois valores pedidos, somente quando o campo está
 *    vazio (nunca sobrescreve valor já gravado pela equipe):
 *      - pickup_hours    = "SEGUNDA A SEXTA — DAS 08:10 ÀS 11:30 E DAS 12:10 ÀS 17H"
 *      - operating_hours = "SEGUNDA A SEXTA — DAS 08:00 ÀS 12H E DAS 13H ÀS 17:24"
 */
migrate(
  (app) => {
    const PICKUP_DEFAULT = 'SEGUNDA A SEXTA — DAS 08:10 ÀS 11:30 E DAS 12:10 ÀS 17H'
    const OPERATING_DEFAULT = 'SEGUNDA A SEXTA — DAS 08:00 ÀS 12H E DAS 13H ÀS 17:24'

    const col = app.findCollectionByNameOrId('company_profile')

    // 1) campo pickup_hours (idempotente)
    let hasPickup = false
    try {
      col.fields.getByName('pickup_hours')
      hasPickup = true
    } catch (_) {
      hasPickup = false
    }
    if (!hasPickup) {
      const field = new Field({
        type: 'text',
        name: 'pickup_hours',
        max: 500,
      })
      col.fields.add(field)
      app.save(col)
      console.log('[COMPANY_PICKUP_HOURS] campo pickup_hours criado em company_profile')
    }

    // 2) seed idempotente nos registros existentes (só quando vazio)
    const records = app.findRecordsByFilter('company_profile', 'id != ""', '', 0, 0)
    let seededPickup = 0
    let seededOperating = 0
    records.forEach((rec) => {
      const pickup = String(rec.getString('pickup_hours') || '').trim()
      const operating = String(rec.getString('operating_hours') || '').trim()
      let changed = false
      if (!pickup) {
        rec.set('pickup_hours', PICKUP_DEFAULT)
        seededPickup++
        changed = true
      }
      if (!operating) {
        rec.set('operating_hours', OPERATING_DEFAULT)
        seededOperating++
        changed = true
      }
      if (changed) app.save(rec)
    })
    console.log(
      '[COMPANY_PICKUP_HOURS] pickup seeded:',
      seededPickup,
      'operating seeded:',
      seededOperating,
    )
  },
  (app) => {
    // down: remove o campo pickup_hours (operating_hours é pré-existente).
    try {
      const col = app.findCollectionByNameOrId('company_profile')
      col.fields.removeByName('pickup_hours')
      app.save(col)
    } catch (_) {}
  },
)
