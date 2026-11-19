// Backfill 0.0.858: repara os contatos estruturados do formulário de clientes.
// BUG: updateClient (services/clients.ts) não stringificava company_contacts /
// purchase_contacts / finance_contacts; pelo caminho FormData o valor virava
// a string literal "[object Object]" e os blocos 3/4/5 perdiam os dados.
// Migração IDEMPOTENTE: só regrava registros cujo campo está corrompido,
// reconstruindo o JSON a partir dos campos planos legados (sempre sincronizados
// pelo formulário). Em banco vazio não faz nada.
migrate(
  (app) => {
    const corrupted = '[object Object]'

    const findCorruptedIds = (fieldName) => {
      const ids = []
      const records = app.findRecordsByFilter('clients', `${fieldName} = "${corrupted}"`, '', 0, 0)
      for (const r of records) ids.push(r.id)
      return ids
    }

    const companyIds = findCorruptedIds('company_contacts')
    const purchaseIds = findCorruptedIds('purchase_contacts')
    const financeIds = findCorruptedIds('finance_contacts')

    const touched = new Set([...companyIds, ...purchaseIds, ...financeIds])

    if (touched.size === 0) {
      console.log('[0.0.858-backfill-contacts] nenhum registro corrompido — nada a fazer')
      return
    }

    for (const id of touched) {
      const rec = app.findRecordById('clients', id)

      const buildContact = (name, role, whatsapp, email) => ({
        name: name || '',
        role: role || '',
        whatsapp: whatsapp || '',
        email: email || '',
        birthday: '',
      })

      const isCorrupted = (v) => String(v || '') === corrupted

      // Contatos da empresa: legado = email/phone/whatsapp (nome nasce em branco,
      // mesma convenção do formulário [0.0.832] — nunca autopreencher com a razão social)
      if (isCorrupted(rec.getString('company_contacts'))) {
        rec.set(
          'company_contacts',
          JSON.stringify([buildContact('', '', rec.getString('whatsapp'), rec.getString('email'))]),
        )
      }

      if (isCorrupted(rec.getString('purchase_contacts'))) {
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

      if (isCorrupted(rec.getString('finance_contacts'))) {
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
      `[0.0.858-backfill-contacts] reparados ${touched.size} registro(s) de clientes (company=${companyIds.length}, purchase=${purchaseIds.length}, finance=${financeIds.length})`,
    )
  },
  (app) => {
    // down: sem reversão de dados — o estado anterior era justamente o corrompido
  },
)
