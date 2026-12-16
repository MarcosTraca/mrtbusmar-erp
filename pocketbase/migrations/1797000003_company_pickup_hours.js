/// <reference path="../pb_data/types.d.ts" />
// [0.0.1352] Horário de entrega/retirada de mercadoria no perfil da empresa.
// Adiciona o campo pickup_hours (texto, até 500 chars) à coleção company_profile
// e semeia os valores iniciais informados pelo usuário:
//   - pickup_hours:     "SEGUNDA A SEXTA — DAS 08:10 ÀS 11:30 E DAS 12:10 ÀS 17H"
//   - operating_hours:  "SEGUNDA A SEXTA — DAS 08:00 ÀS 12H E DAS 13H ÀS 17:24"
// Idempotente: campo só é adicionado se faltar; valores só são gravados se o
// registro existente tiver o campo vazio (nada é sobrescrito às cegas).
migrate(
  (app) => {
    let col = null
    try {
      col = app.findCollectionByNameOrId('company_profile')
    } catch (err) {
      console.log('[1797000003] company_profile não encontrada — no-op: ' + err)
      return
    }

    if (!col.fields.getByName('pickup_hours')) {
      col.fields.add(new TextField({ name: 'pickup_hours', max: 500 }))
      app.save(col)
      console.log('[1797000003] campo pickup_hours adicionado a company_profile')
    }

    const PICKUP_DEFAULT = 'SEGUNDA A SEXTA — DAS 08:10 ÀS 11:30 E DAS 12:10 ÀS 17H'
    const OPERATING_DEFAULT = 'SEGUNDA A SEXTA — DAS 08:00 ÀS 12H E DAS 13H ÀS 17:24'

    try {
      const rec = app.findFirstRecordByFilter('company_profile', 'id != ""')
      if (!rec) {
        console.log('[1797000003] nenhum registro de company_profile — nada a semear')
        return
      }
      const currentPickup = String(rec.getString('pickup_hours') || '').trim()
      const currentOperating = String(rec.getString('operating_hours') || '').trim()
      const pickup = currentPickup || PICKUP_DEFAULT
      const operating = currentOperating || OPERATING_DEFAULT
      if (pickup === currentPickup && operating === currentOperating) {
        console.log('[1797000003] horários já preenchidos — nada a gravar')
        return
      }
      rec.set('pickup_hours', pickup)
      rec.set('operating_hours', operating)
      app.save(rec)
      console.log('[1797000003] horários iniciais gravados em company_profile')
    } catch (err) {
      console.log('[1797000003] aviso ao semear valores: ' + err)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('company_profile')
      if (col.fields.getByName('pickup_hours')) {
        col.fields.removeByName('pickup_hours')
        app.save(col)
      }
    } catch (_) {}
  },
)
