migrate(
  (app) => {
    const clientsCol = app.findCollectionByNameOrId('clients')

    if (!clientsCol.fields.getByName('company_contacts')) {
      clientsCol.fields.add(new JSONField({ name: 'company_contacts' }))
    }
    if (!clientsCol.fields.getByName('purchase_contacts')) {
      clientsCol.fields.add(new JSONField({ name: 'purchase_contacts' }))
    }
    if (!clientsCol.fields.getByName('finance_contacts')) {
      clientsCol.fields.add(new JSONField({ name: 'finance_contacts' }))
    }

    app.save(clientsCol)

    // Backfill defensivo: converter contatos existentes em primeiro item da lista se ainda vazia
    const clients = app.findRecordsByFilter('clients', '', 'created', 500, 0)
    for (let i = 0; i < clients.length; i++) {
      const c = clients[i]
      let changed = false

      // 1. Contatos da Empresa (antigo Contato Geral: email, phone, whatsapp)
      let companyList = []
      try {
        const raw = c.getString('company_contacts')
        if (raw) companyList = JSON.parse(raw) || []
      } catch (_) {
        companyList = []
      }

      const cEmail = c.getString('email')
      const cPhone = c.getString('phone')
      const cWhatsapp = c.getString('whatsapp')

      if (companyList.length === 0 && (cEmail || cPhone || cWhatsapp)) {
        companyList.push({
          id: 'contact_init_' + i,
          name: c.getString('name') || '',
          role: '',
          whatsapp: cWhatsapp,
          phone: cPhone,
          email: cEmail,
          birthday: '',
        })
        c.set('company_contacts', JSON.stringify(companyList))
        changed = true
      }

      // 2. Setor de Compras (purchase_email, purchase_phone, purchase_whatsapp)
      let purchaseList = []
      try {
        const raw = c.getString('purchase_contacts')
        if (raw) purchaseList = JSON.parse(raw) || []
      } catch (_) {
        purchaseList = []
      }

      const pEmail = c.getString('purchase_email')
      const pPhone = c.getString('purchase_phone')
      const pWhatsapp = c.getString('purchase_whatsapp')

      if (purchaseList.length === 0 && (pEmail || pPhone || pWhatsapp)) {
        purchaseList.push({
          id: 'purchase_init_' + i,
          name: '',
          role: 'Comprador',
          whatsapp: pWhatsapp,
          phone: pPhone,
          email: pEmail,
          birthday: '',
        })
        c.set('purchase_contacts', JSON.stringify(purchaseList))
        changed = true
      }

      // 3. Setor Financeiro (finance_email, finance_phone, finance_whatsapp)
      let financeList = []
      try {
        const raw = c.getString('finance_contacts')
        if (raw) financeList = JSON.parse(raw) || []
      } catch (_) {
        financeList = []
      }

      const fEmail = c.getString('finance_email')
      const fPhone = c.getString('finance_phone')
      const fWhatsapp = c.getString('finance_whatsapp')

      if (financeList.length === 0 && (fEmail || fPhone || fWhatsapp)) {
        financeList.push({
          id: 'finance_init_' + i,
          name: '',
          role: 'Financeiro',
          whatsapp: fWhatsapp,
          phone: fPhone,
          email: fEmail,
          birthday: '',
        })
        c.set('finance_contacts', JSON.stringify(financeList))
        changed = true
      }

      if (changed) {
        app.save(c)
      }
    }
  },
  (app) => {
    const clientsCol = app.findCollectionByNameOrId('clients')
    const f1 = clientsCol.fields.getByName('company_contacts')
    if (f1) clientsCol.fields.removeByName('company_contacts')
    const f2 = clientsCol.fields.getByName('purchase_contacts')
    if (f2) clientsCol.fields.removeByName('purchase_contacts')
    const f3 = clientsCol.fields.getByName('finance_contacts')
    if (f3) clientsCol.fields.removeByName('finance_contacts')
    app.save(clientsCol)
  },
)
