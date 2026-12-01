// Backfill 0.0.1047: converte para MINÚSCULAS os e-mails já cadastrados.
// Escopo: clients (email, purchase_email, finance_email, invoice_email e os
// JSONs company_contacts / purchase_contacts / finance_contacts — campo email e
// invoice_email de cada entrada), company_profile (email) e sellers (email).
// FORA do escopo: users.email (identificador de login, índice único) e campos
// de auditoria (created_by_email, author_email, performed_by_email, ...).
// MIGRAÇÃO IDEMPOTENTE: uma linha só é regravada quando o valor ainda contém
// maiúscula (ou espaço nas pontas); em banco vazio ou já normalizado, não faz nada.
migrate(
  (app) => {
    const lower = (v) => {
      const s = String(v || '')
      const out = s.trim().toLowerCase()
      return out === s ? null : out // null = nada a mudar
    }

    // ---- clients: campos planos ----
    const flatFields = ['email', 'purchase_email', 'finance_email', 'invoice_email']
    const flatIds = new Set()
    for (const f of flatFields) {
      // LIKE '%X%' casa qualquer maiúscula (A-Z) no campo
      const recs = app.findRecordsByFilter('clients', `${f} ~ "[A-Z]"`, '', 0, 0)
      for (const r of recs) flatIds.add(r.id)
    }

    // ---- clients: JSONs de contatos ----
    const jsonFields = ['company_contacts', 'purchase_contacts', 'finance_contacts']
    const jsonIds = new Set()
    for (const f of jsonFields) {
      const recs = app.findRecordsByFilter('clients', `${f} ~ "[A-Z]"`, '', 0, 0)
      for (const r of recs) jsonIds.add(r.id)
    }

    const clientIds = new Set([...flatIds, ...jsonIds])
    let clientsChanged = 0

    for (const id of clientIds) {
      const rec = app.findRecordById('clients', id)
      let changed = false

      for (const f of flatFields) {
        const next = lower(rec.getString(f))
        if (next !== null) {
          rec.set(f, next)
          changed = true
        }
      }

      for (const f of jsonFields) {
        const raw = rec.getString(f)
        if (!raw) continue
        let parsed
        try {
          parsed = JSON.parse(raw)
        } catch (e) {
          continue // JSON inválido/corrompido: não mexe (reparo é da migração 0.0.858)
        }
        if (!Array.isArray(parsed)) continue
        let jsonChanged = false
        const out = parsed.map((c) => {
          if (!c || typeof c !== 'object') return c
          let entryChanged = false
          const nc = { ...c }
          if (typeof nc.email === 'string') {
            const next = lower(nc.email)
            if (next !== null) {
              nc.email = next
              entryChanged = true
            }
          }
          if (typeof nc.invoice_email === 'string') {
            const next = lower(nc.invoice_email)
            if (next !== null) {
              nc.invoice_email = next
              entryChanged = true
            }
          }
          if (entryChanged) jsonChanged = true
          return nc
        })
        if (jsonChanged) {
          rec.set(f, JSON.stringify(out))
          changed = true
        }
      }

      if (changed) {
        app.save(rec)
        clientsChanged++
      }
    }

    // ---- company_profile: email ----
    let companyChanged = 0
    const companyRecs = app.findRecordsByFilter('company_profile', 'email ~ "[A-Z]"', '', 0, 0)
    for (const rec of companyRecs) {
      const next = lower(rec.getString('email'))
      if (next !== null) {
        rec.set('email', next)
        app.save(rec)
        companyChanged++
      }
    }

    // ---- sellers: email ----
    let sellersChanged = 0
    const sellerRecs = app.findRecordsByFilter('sellers', 'email ~ "[A-Z]"', '', 0, 0)
    for (const rec of sellerRecs) {
      const next = lower(rec.getString('email'))
      if (next !== null) {
        rec.set('email', next)
        app.save(rec)
        sellersChanged++
      }
    }

    console.log(
      `[0.0.1047-lowercase-emails] clients=${clientsChanged}, company_profile=${companyChanged}, sellers=${sellersChanged}`,
    )
  },
  (app) => {
    // down: sem reversão — o estado anterior (maiúsculas) é justamente o corrigido
  },
)
