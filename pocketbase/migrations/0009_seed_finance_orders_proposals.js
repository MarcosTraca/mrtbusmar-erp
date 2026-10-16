migrate(
  (app) => {
    const financeCol = app.findCollectionByNameOrId('finance_entries')
    const soCol = app.findCollectionByNameOrId('service_orders')
    const spCol = app.findCollectionByNameOrId('service_proposals')
    const clientsCol = app.findCollectionByNameOrId('clients')
    const itemsCol = app.findCollectionByNameOrId('items')

    // Idempotência
    if (app.countRecords('finance_entries') > 0) return

    // Busca clientes para vincular
    const clients = app.findRecordsByFilter('clients', '', 'name', 10, 0)
    if (clients.length === 0) return

    // Identifica cliente liberado e não liberado
    let clientLiberado = clients.find((c) => c.getBool('billing_released'))
    let clientNaoLiberado = clients.find((c) => !c.getBool('billing_released'))

    if (!clientLiberado) clientLiberado = clients[0]
    if (!clientNaoLiberado) clientNaoLiberado = clients[clients.length - 1]

    const today = new Date()
    const pastDate = new Date(today.getTime() - 15 * 24 * 60 * 60 * 1000).toISOString()
    const futureDate = new Date(today.getTime() + 15 * 24 * 60 * 60 * 1000).toISOString()
    const paidDate = new Date(today.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString()

    // 1. Entrada vencida a receber (gera débito em atraso para o cliente não liberado)
    const entryOverdue = new Record(financeCol)
    entryOverdue.set('type', 'receivable')
    entryOverdue.set('client', clientNaoLiberado.id)
    entryOverdue.set('description', 'NF-e 1042 · Corte a laser chapa carbono 3mm')
    entryOverdue.set('amount', 3450.0)
    entryOverdue.set('due_date', pastDate)
    entryOverdue.set('status', 'vencido')
    entryOverdue.set('notes', 'Título em atraso - cobrança enviada por e-mail')
    app.save(entryOverdue)

    // Atualiza has_overdue_debts no cliente
    clientNaoLiberado.set('has_overdue_debts', true)
    app.save(clientNaoLiberado)

    // 2. Entrada a receber em aberto a vencer (para o cliente liberado)
    const entryOpen = new Record(financeCol)
    entryOpen.set('type', 'receivable')
    entryOpen.set('client', clientLiberado.id)
    entryOpen.set('description', 'NF-e 1088 · Dobra CNC perfis industriais')
    entryOpen.set('amount', 6820.0)
    entryOpen.set('due_date', futureDate)
    entryOpen.set('status', 'aberto')
    entryOpen.set('notes', 'Faturamento 28 DDL autorizado pelo financeiro')
    app.save(entryOpen)

    // 3. Entrada já paga a receber
    const entryPaid = new Record(financeCol)
    entryPaid.set('type', 'receivable')
    entryPaid.set('client', clientLiberado.id)
    entryPaid.set('description', 'NF-e 0995 · Calandragem de chapas')
    entryPaid.set('amount', 2150.0)
    entryPaid.set('due_date', pastDate)
    entryPaid.set('paid_at', paidDate)
    entryPaid.set('status', 'pago')
    entryPaid.set('notes', 'Liquidado via Pix / Banco Itaú')
    app.save(entryPaid)

    // 4. Conta a pagar (despesa operacional)
    const entryPayable = new Record(financeCol)
    entryPayable.set('type', 'payable')
    entryPayable.set('description', 'Compra de insumos de corte / bicos de laser Bystronic')
    entryPayable.set('amount', 1890.0)
    entryPayable.set('due_date', futureDate)
    entryPayable.set('status', 'aberto')
    entryPayable.set('notes', 'Fornecedor Laser Parts RJ')
    app.save(entryPayable)

    // Itens para compor ordens e propostas
    const items = app.findRecordsByFilter('items', '', 'name', 5, 0)
    const sampleItems = items.map((it) => ({
      itemId: it.id,
      name: it.getString('name'),
      unit: it.getString('unit'),
      quantity: 2,
      unitPrice: it.getFloat('price') || 50,
      subtotal: 2 * (it.getFloat('price') || 50),
    }))
    const totalSample = sampleItems.reduce((acc, curr) => acc + curr.subtotal, 0) || 450

    // 5. Ordem de Serviço de demonstração para cliente liberado
    const so1 = new Record(soCol)
    so1.set('number', 'OS-0001')
    so1.set('client', clientLiberado.id)
    so1.set('status', 'em producao')
    so1.set('items', JSON.stringify(sampleItems))
    so1.set('total', totalSample)
    so1.set('description', 'Corte e dobra de 12 peças estruturais conforme projeto CAD rev3')
    so1.set('responsible', 'Marco Straca')
    so1.set('due_date', futureDate)
    so1.set('notes', 'Entrega prioritária na fábrica da Zona Norte.')
    app.save(so1)

    // 6. Proposta de serviço de demonstração
    const sp1 = new Record(spCol)
    sp1.set('number', 'PROP-0001')
    sp1.set('client', clientLiberado.id)
    sp1.set('status', 'enviada')
    sp1.set('items', JSON.stringify(sampleItems))
    sp1.set('total', totalSample)
    const validUntilDate = new Date(today.getTime() + 10 * 24 * 60 * 60 * 1000).toISOString()
    sp1.set('valid_until', validUntilDate)
    sp1.set('responsible', 'Marco Straca')
    sp1.set('notes', 'Proposta com condições especiais faturadas para 28 dias.')
    app.save(sp1)
  },
  (app) => {
    // rollback seguro
  },
)
