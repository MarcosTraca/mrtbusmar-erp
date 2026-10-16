/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Seed Usuário Inicial
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', 'marcostraca@icloud.com')
    } catch (_) {
      const userRecord = new Record(users)
      userRecord.setEmail('marcostraca@icloud.com')
      userRecord.setPassword('Skip@Pass')
      userRecord.setVerified(true)
      userRecord.set('name', 'Marco Straca (MRT Busmar)')
      app.save(userRecord)
    }

    // 2. Seed 6 Clientes Industriais do RJ
    const clientsCol = app.findCollectionByNameOrId('clients')
    const demoClients = [
      {
        name: 'Metalúrgica Rio Forte LTDA',
        cnpj: '12.345.678/0001-90',
        state_registration: '87.654.321',
        municipal_registration: '1.234.567',
        nire: '33201234567',
        email: 'contato@rioforte.ind.br',
        phone: '(21) 3456-7890',
        whatsapp: '(21) 98765-4321',
        purchase_email: 'compras@rioforte.ind.br',
        purchase_phone: '(21) 3456-7892',
        purchase_whatsapp: '(21) 98765-1122',
        finance_email: 'financeiro@rioforte.ind.br',
        finance_phone: '(21) 3456-7895',
        finance_whatsapp: '(21) 98765-3344',
        invoice_email: 'fiscal.nfe@rioforte.ind.br',
        notes:
          'Demanda frequente de corte a laser de chapa de aço carbono e dobra CNC de calhas e tubos industriais para galpões na Zona Norte do RJ.',
      },
      {
        name: 'Usinagem Guanabara SA',
        cnpj: '23.456.789/0001-01',
        state_registration: '76.543.210',
        municipal_registration: '2.345.678',
        nire: '33202345678',
        email: 'atendimento@usinagemguanabara.com.br',
        phone: '(21) 2233-4455',
        whatsapp: '(21) 99123-4567',
        purchase_email: 'suprimentos@usinagemguanabara.com.br',
        purchase_phone: '(21) 2233-4456',
        purchase_whatsapp: '(21) 99123-8899',
        finance_email: 'pagamentos@usinagemguanabara.com.br',
        finance_phone: '(21) 2233-4458',
        finance_whatsapp: '(21) 99123-7766',
        invoice_email: 'nfe@usinagemguanabara.com.br',
        notes:
          'Peças técnicas usinadas e corte a plasma de alta espessura. Pagamento em 28 DDL faturado.',
      },
      {
        name: 'AçoMax Indústria Metal-Mecânica',
        cnpj: '34.567.890/0001-12',
        state_registration: '65.432.109',
        municipal_registration: '3.456.789',
        nire: '33203456789',
        email: 'contato@acomaxrio.com.br',
        phone: '(21) 2671-9988',
        whatsapp: '(21) 98111-2233',
        purchase_email: 'compras@acomaxrio.com.br',
        purchase_phone: '(21) 2671-9980',
        purchase_whatsapp: '(21) 98111-4455',
        finance_email: 'contasapagar@acomaxrio.com.br',
        finance_phone: '(21) 2671-9985',
        finance_whatsapp: '(21) 98111-6677',
        invoice_email: 'xml@acomaxrio.com.br',
        notes:
          'Contratos de longo prazo em corte a laser inox 304 e dobra de perfis estruturais pesados.',
      },
      {
        name: 'Ferro & Forma Estruturas Ltda',
        cnpj: '45.678.901/0001-23',
        state_registration: '54.321.098',
        municipal_registration: '4.567.890',
        nire: '33204567890',
        email: 'projetos@ferroeforma.com.br',
        phone: '(21) 3344-5566',
        whatsapp: '(21) 97234-5678',
        purchase_email: 'cotacoes@ferroeforma.com.br',
        purchase_phone: '(21) 3344-5567',
        purchase_whatsapp: '(21) 97234-9988',
        finance_email: 'financeiro@ferroeforma.com.br',
        finance_phone: '(21) 3344-5568',
        finance_whatsapp: '(21) 97234-1122',
        invoice_email: 'faturamento@ferroeforma.com.br',
        notes:
          'Fabricante de estruturas metálicas e coberturas industriais. Compra grande volume de rufos, calhas e chapas dobradas.',
      },
      {
        name: 'ConstruMetal RJ Obras Industriais',
        cnpj: '56.789.012/0001-34',
        state_registration: '43.210.987',
        municipal_registration: '5.678.901',
        nire: '33205678901',
        email: 'obras@construmetalrj.ind.br',
        phone: '(21) 3890-1234',
        whatsapp: '(21) 96543-2109',
        purchase_email: 'compras.rj@construmetalrj.ind.br',
        purchase_phone: '(21) 3890-1235',
        purchase_whatsapp: '(21) 96543-8877',
        finance_email: 'tesouraria@construmetalrj.ind.br',
        finance_phone: '(21) 3890-1238',
        finance_whatsapp: '(21) 96543-6655',
        invoice_email: 'notas@construmetalrj.ind.br',
        notes:
          'Atua em obras de infraestrutura no Porto do Rio e Caju. Demanda regular de corte com tolerâncias rigorosas.',
      },
      {
        name: 'TecnoChapas Industrial e Engenharia',
        cnpj: '67.890.123/0001-45',
        state_registration: '32.109.876',
        municipal_registration: '6.789.012',
        nire: '33206789012',
        email: 'engenharia@tecnochapas.com.br',
        phone: '(21) 2450-8800',
        whatsapp: '(21) 99876-5432',
        purchase_email: 'pedidos@tecnochapas.com.br',
        purchase_phone: '(21) 2450-8802',
        purchase_whatsapp: '(21) 99876-1122',
        finance_email: 'financeiro@tecnochapas.com.br',
        finance_phone: '(21) 2450-8805',
        finance_whatsapp: '(21) 99876-3344',
        invoice_email: 'fiscal@tecnochapas.com.br',
        notes:
          'Parceiro em calandra de tubos, solda TIG/MAG certificada e protótipos de chapas em aço inox e alumínio naval.',
      },
    ]

    const clientRecords = []
    for (let i = 0; i < demoClients.length; i++) {
      const c = demoClients[i]
      let record
      try {
        record = app.findFirstRecordByData('clients', 'name', c.name)
      } catch (_) {
        record = new Record(clientsCol)
        record.set('name', c.name)
        record.set('cnpj', c.cnpj)
        record.set('state_registration', c.state_registration)
        record.set('municipal_registration', c.municipal_registration)
        record.set('nire', c.nire)
        record.set('email', c.email)
        record.set('phone', c.phone)
        record.set('whatsapp', c.whatsapp)
        record.set('purchase_email', c.purchase_email)
        record.set('purchase_phone', c.purchase_phone)
        record.set('purchase_whatsapp', c.purchase_whatsapp)
        record.set('finance_email', c.finance_email)
        record.set('finance_phone', c.finance_phone)
        record.set('finance_whatsapp', c.finance_whatsapp)
        record.set('invoice_email', c.invoice_email)
        record.set('notes', c.notes)
        app.save(record)
      }
      clientRecords.push(record)
    }

    // 3. Seed 8 Itens (inclui item em falta com estoque 0 e serviços)
    const itemsCol = app.findCollectionByNameOrId('items')
    const demoItems = [
      {
        name: 'Chapa de aço carbono 3mm',
        category: 'Matéria-prima',
        unit: 'kg',
        quantity: 1200,
        price: 8.5,
        notes: 'Chapa ASTM A36 padrão industrial para corte e dobra CNC.',
      },
      {
        name: 'Chapa de aço inox 304 2mm',
        category: 'Matéria-prima',
        unit: 'm²',
        quantity: 340,
        price: 95.0,
        notes: 'Acabamento escovado/brilhante para alimentício e químico.',
      },
      {
        name: 'Chapa de alumínio 5052 5mm',
        category: 'Matéria-prima',
        unit: 'm²',
        quantity: 0,
        price: 120.0,
        notes:
          'Chapa naval alta resistência à corrosão. Estoque zerado — aguardando chegada de fornecedor.',
      },
      {
        name: 'Serviço de Corte a Laser',
        category: 'Serviço',
        unit: 'un',
        quantity: 0,
        price: 0.05,
        notes: 'Valor cobrado por milímetro de corte e espessura do material.',
      },
      {
        name: 'Serviço de Dobra de Chapa CNC',
        category: 'Serviço',
        unit: 'un',
        quantity: 0,
        price: 15.0,
        notes: 'Valor por golpe de dobra com matriz e punção adequados.',
      },
      {
        name: 'Calha metálica 300mm',
        category: 'Produto',
        unit: 'm',
        quantity: 150,
        price: 45.0,
        notes: 'Calha moldada sob medida em chapa galvanizada #24 (0,65mm).',
      },
      {
        name: 'Rufo galvanizado',
        category: 'Produto',
        unit: 'm',
        quantity: 80,
        price: 38.0,
        notes: 'Rufo pingadeira com corte longitudinal de precisão.',
      },
      {
        name: 'Tubo de aço quadrado 40x40',
        category: 'Peça',
        unit: 'm',
        quantity: 500,
        price: 22.0,
        notes: 'Tubo estrutural soldado costura longitudinal espessura 2,00mm.',
      },
    ]

    const itemRecords = []
    for (let i = 0; i < demoItems.length; i++) {
      const itemData = demoItems[i]
      let record
      try {
        record = app.findFirstRecordByData('items', 'name', itemData.name)
      } catch (_) {
        record = new Record(itemsCol)
        record.set('name', itemData.name)
        record.set('category', itemData.category)
        record.set('unit', itemData.unit)
        record.set('quantity', itemData.quantity)
        record.set('price', itemData.price)
        record.set('notes', itemData.notes)
        app.save(record)
      }
      itemRecords.push(record)
    }

    // 4. Seed 6 Movimentações realistas
    const movementsCol = app.findCollectionByNameOrId('movements')
    const now = new Date()
    const d1 = new Date(now.getTime() - 4 * 86400000)
      .toISOString()
      .replace('T', ' ')
      .substring(0, 19)
    const d2 = new Date(now.getTime() - 3 * 86400000)
      .toISOString()
      .replace('T', ' ')
      .substring(0, 19)
    const d3 = new Date(now.getTime() - 2 * 86400000)
      .toISOString()
      .replace('T', ' ')
      .substring(0, 19)
    const d4 = new Date(now.getTime() - 1 * 86400000)
      .toISOString()
      .replace('T', ' ')
      .substring(0, 19)
    const d5 = new Date(now.getTime() - 4 * 3600000)
      .toISOString()
      .replace('T', ' ')
      .substring(0, 19)
    const d6 = now.toISOString().replace('T', ' ').substring(0, 19)

    const demoMovements = [
      {
        type: 'Entrada',
        client: clientRecords[0].id, // Metalúrgica Rio Forte
        item: itemRecords[0].id, // Chapa de aço carbono 3mm
        quantity: 1200,
        date: d1,
        notes: 'Recebimento de lote de bobina fatiada em chapas 3mm pela siderúrgica parceira.',
      },
      {
        type: 'Enviado à produção',
        client: clientRecords[1].id, // Usinagem Guanabara
        item: itemRecords[1].id, // Chapa de aço inox 304 2mm
        quantity: 40,
        date: d2,
        notes:
          'Corte a laser de tampos industriais para misturadores químicos da Usinagem Guanabara.',
      },
      {
        type: 'Saída',
        client: clientRecords[3].id, // Ferro & Forma Estruturas
        item: itemRecords[5].id, // Calha metálica 300mm
        quantity: 50,
        date: d3,
        notes: 'Entrega de 50 metros de calhas para instalação no galpão de Duque de Caxias.',
      },
      {
        type: 'Atendimento do dia',
        client: clientRecords[2].id, // AçoMax Indústria
        item: itemRecords[3].id, // Serviço de Corte a Laser
        quantity: 1,
        date: d4,
        notes:
          'Cotação enviada via WhatsApp de compras para corte de 180 peças em inox 304. Aguardando aprovação.',
      },
      {
        type: 'Enviado à produção',
        client: clientRecords[4].id, // ConstruMetal RJ
        item: itemRecords[7].id, // Tubo de aço quadrado 40x40
        quantity: 80,
        date: d5,
        notes: 'Corte em esquadro e furação CNC de tubos para montantes de mezanino metálico.',
      },
      {
        type: 'Atendimento do dia',
        client: clientRecords[5].id, // TecnoChapas
        item: itemRecords[4].id, // Serviço de Dobra de Chapa CNC
        quantity: 1,
        date: d6,
        notes:
          'Alinhamento técnico por telefone com engenharia da TecnoChapas sobre raio de curvatura em calandra.',
      },
    ]

    for (let i = 0; i < demoMovements.length; i++) {
      const mov = demoMovements[i]
      try {
        app.findFirstRecordByFilter(
          'movements',
          "client = '" + mov.client + "' && notes = '" + mov.notes.replace(/'/g, "''") + "'",
        )
      } catch (_) {
        const record = new Record(movementsCol)
        record.set('type', mov.type)
        record.set('client', mov.client)
        record.set('item', mov.item)
        record.set('quantity', mov.quantity)
        record.set('date', mov.date)
        record.set('notes', mov.notes)
        app.save(record)
      }
    }
  },
  (app) => {
    // down logic
  },
)
