// Backfill 0.0.858 v2: repara company/purchase/finance_contacts = "[object Object]".
// A v1 (1750100075) salvou os registros mas não gravou nada: getString() num campo
// JSON com conteúdo JSON INVÁLIDO ("[object Object]") não devolve a string literal,
// então o guard isCorrupted pulava cada set(). Aqui não lemos o campo: confiamos nos
// IDs achados pelo filtro de igualdade de string e reconstruímos a partir dos campos
// planos legados. IDEMPOTENTE — em banco vazio ou já reparado, não faz nada.
migrate(
  (app) => {
    const findCorruptedIds = (fieldName) => {
      const ids = []
      const records = app.findRecordsByFilter(
        'clients',
        `${fieldName} = "[object Object]"`,
        '',
        0,
        0,
      )
      for (const r of records) ids.push(r.id)
      return ids
    }

    const companyIds = findCorruptedIds('company_contacts')
    const purchaseIds = findCorruptedIds('purchase_contacts')
    const financeIds = findCorruptedIds('finance_contacts')

    const touched = new Set([...companyIds, ...purchaseIds, ...financeIds])

    if (touched.size === 0) {
      console.log('[0.0.858-backfill-contacts-v2] nenhum registro corrompido — nada a fazer')
      return
    }

    const buildContact = (name, role, whatsapp, email) => ({
      name: name || '',
      role: role || '',
      whatsapp: whatsapp || '',
      email: email || '',
      birthday: '',
    })

    const companySet = new Set(companyIds)
    const purchaseSet = new Set(purchaseIds)
    const financeSet = new Set(financeIds)

    for (const id of touched) {
      const rec = app.findRecordById('clients', id)

      // Contatos da empresa: nome nasce em branco (convenção [0.0.832] — nunca
      // autopreencher com a razão social), herdando whatsapp/email legados.
      if (companySet.has(id)) {
        rec.set(
          'company_contacts',
          JSON.stringify([buildContact('', '', rec.getString('whatsapp'), rec.getString('email'))]),
        )
      }

      if (purchaseSet.has(id)) {
        rec.set(
          'purchase_contacts',
          JSON.stringify([
            buildContact(
              '',
              'Comprador',
              rec.getString('purchase_whatsapp'),
              rec.getString('purchase_email'),
            ),
          ]),
        )
      }

      if (financeSet.has(id)) {
        rec.set(
          'finance_contacts',
          JSON.stringify([
            buildContact(
              '',
              'Financeiro',
              rec.getString('finance_whatsapp'),
              rec.getString('finance_email'),
            ),
          ]),
        )
      }

      app.save(rec)
    }

    console.log(
      `[0.0.858-backfill-contacts-v2] reparados ${touched.size} registro(s) (company=${companyIds.length}, purchase=${purchaseIds.length}, finance=${financeIds.length})`,
    )
  },
  (app) => {
    // down: sem reversão de dados — o estado anterior era justamente o corrompido
  },
)
