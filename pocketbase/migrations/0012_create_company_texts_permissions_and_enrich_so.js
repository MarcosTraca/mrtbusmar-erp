migrate(
  (app) => {
    // 1. Coleção company_profile (Minha Empresa)
    let companyProfileCol
    try {
      companyProfileCol = app.findCollectionByNameOrId('company_profile')
    } catch (_) {
      companyProfileCol = new Collection({
        name: 'company_profile',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'trade_name', type: 'text' }, // Nome Fantasia
          { name: 'legal_name', type: 'text', required: true }, // Razão Social
          { name: 'cnpj', type: 'text' },
          { name: 'state_registration', type: 'text' }, // Inscrição Estadual
          { name: 'municipal_registration', type: 'text' }, // Inscrição Municipal
          { name: 'nire', type: 'text' },
          { name: 'foundation_date', type: 'date' },
          { name: 'postal_code', type: 'text' },
          { name: 'address', type: 'text' },
          { name: 'number', type: 'text' },
          { name: 'complement', type: 'text' },
          { name: 'neighborhood', type: 'text' },
          { name: 'city', type: 'text' },
          { name: 'state', type: 'text' },
          { name: 'phone', type: 'text' },
          { name: 'whatsapp', type: 'text' },
          { name: 'email', type: 'text' },
          { name: 'website', type: 'text' },
          {
            name: 'logo',
            type: 'file',
            maxSelect: 1,
            maxSize: 5242880,
            mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'],
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_company_profile_cnpj ON company_profile (cnpj)'],
      })
      app.save(companyProfileCol)

      // Seed inicial dos dados da MRT Busmar
      const rec = new Record(companyProfileCol)
      rec.set('trade_name', 'MRT Busmar Corte e Dobra')
      rec.set('legal_name', 'MRT BUSMAR CORTE E DOBRA DE METAIS LTDA')
      rec.set('cnpj', '12.345.678/0001-90')
      rec.set('state_registration', '87.654.321')
      rec.set('municipal_registration', '1234567')
      rec.set('nire', '33201234567')
      rec.set('postal_code', '21011-000')
      rec.set('address', 'Avenida Brasil')
      rec.set('number', '15000')
      rec.set('neighborhood', 'Penha Circular')
      rec.set('city', 'Rio de Janeiro')
      rec.set('state', 'RJ')
      rec.set('phone', '(21) 97993-0116')
      rec.set('whatsapp', '(21) 97993-0116')
      rec.set('email', 'vendas@mrtbusmar.com.br')
      rec.set('website', 'https://mrtbusmar.com.br')
      app.save(rec)
    }

    // 2. Coleção document_texts (Dizeres de propostas, WhatsApp, E-mail, Avaliação)
    let docTextsCol
    try {
      docTextsCol = app.findCollectionByNameOrId('document_texts')
    } catch (_) {
      docTextsCol = new Collection({
        name: 'document_texts',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'key', type: 'text', required: true },
          { name: 'title', type: 'text', required: true },
          { name: 'category', type: 'text' }, // 'proposta', 'whatsapp', 'email', 'avaliacao'
          { name: 'content', type: 'text' },
          { name: 'description', type: 'text' },
          { name: 'company_phone', type: 'text' },
          { name: 'company_email', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_document_texts_key ON document_texts (key)'],
      })
      app.save(docTextsCol)

      // Seeds dos dizeres com placeholders {colaborador}, {empresa}, {cliente}, etc.
      const initialTexts = [
        {
          key: 'whatsapp_proposta',
          title: 'Envio de Proposta via WhatsApp',
          category: 'whatsapp',
          company_phone: '(21) 97993-0116',
          company_email: 'vendas@mrtbusmar.com.br',
          description: 'Texto enviado ao WhatsApp do cliente com link e detalhes da proposta',
          content:
            'Olá, *{cliente}*! Tudo bem?\n\n' +
            'Segue a Proposta de Serviço da *MRT Busmar (Corte e Dobra de Chapas RJ)*:\n\n' +
            '📄 *Proposta nº:* {numero}\n' +
            '🗓 *Validade da Proposta:* {validade}\n' +
            '⏱ *Prazo de Execução:* {prazo}\n' +
            '💳 *Condição de Pagamento:* {condicao_pagamento}\n\n' +
            '*Itens e Serviços:*\n{itens}\n\n' +
            '💰 *Valor Total:* *{total}*\n\n' +
            '{observacoes}\n' +
            '⭐ *Avalie nosso atendimento:*\n{link_avaliacao}\n\n' +
            'Para confirmar seu pedido, responda com uma das opções abaixo:\n' +
            '[  ] *Aprovado*\n' +
            '[  ] *Não Aprovado*\n\n' +
            'Ficamos à disposição para esclarecer qualquer dúvida!\n\n' +
            'Atenciosamente,\n*{colaborador}* · MRT Busmar\nWhatsApp: (21) 97993-0116',
        },
        {
          key: 'email_proposta',
          title: 'Envio de Proposta via E-mail',
          category: 'email',
          company_phone: '(21) 97993-0116',
          company_email: 'vendas@mrtbusmar.com.br',
          description: 'Texto do corpo de e-mail ao encaminhar orçamento comercial',
          content:
            'Prezado(a) {cliente},\n\n' +
            'Encaminhamos anexa a Proposta de Serviço nº {numero} referente aos serviços solicitados de corte e dobra industrial.\n\n' +
            'Resumo da Proposta:\n' +
            '- Proposta nº: {numero}\n' +
            '- Validade: {validade}\n' +
            '- Prazo de Execução: {prazo}\n' +
            '- Condições de Pagamento: {condicao_pagamento}\n' +
            '- Valor Total: {total}\n\n' +
            'Itens Discriminados:\n{itens}\n\n' +
            '{observacoes}\n' +
            'Link para Avaliação do Atendimento:\n{link_avaliacao}\n\n' +
            'Por gentileza, responda a este e-mail aprovando a proposta para início da programação fabril.\n\n' +
            'Cordialmente,\n{colaborador}\nMRT Busmar Corte e Dobra RJ\nE-mail: vendas@mrtbusmar.com.br | Tel/WhatsApp: (21) 97993-0116',
        },
        {
          key: 'whatsapp_avaliacao',
          title: 'Envio de Link de Avaliação',
          category: 'avaliacao',
          company_phone: '(21) 97993-0116',
          company_email: 'vendas@mrtbusmar.com.br',
          description: 'Mensagem dedicada solicitando avaliação do atendimento',
          content:
            'Olá, *{cliente}*! Sua opinião é muito importante para nós da MRT Busmar.\n\n' +
            'Poderia avaliar em 30 segundos o atendimento da proposta {numero}?\n' +
            '👉 {link_avaliacao}\n\n' +
            'Muito obrigado!\n*{colaborador}* · MRT Busmar',
        },
        {
          key: 'dizeres_gerais_proposta',
          title: 'Dizeres Padrão Impressos da Proposta',
          category: 'proposta',
          company_phone: '(21) 97993-0116',
          company_email: 'vendas@mrtbusmar.com.br',
          description: 'Observações padrão incluídas no rodapé/observações da proposta técnica',
          content:
            'Material fornecido pelo cliente sujeito a conferência dimensional no recebimento.\n' +
            'Tolerâncias de corte e dobra conforme norma ABNT/ISO 9013.\n' +
            'Em caso de dúvidas entre em contato com nosso departamento comercial.\n' +
            'Atendimento realizado por: {colaborador} (MRT Busmar - vendas@mrtbusmar.com.br)',
        },
      ]

      for (const t of initialTexts) {
        const rec = new Record(docTextsCol)
        rec.set('key', t.key)
        rec.set('title', t.title)
        rec.set('category', t.category)
        rec.set('company_phone', t.company_phone)
        rec.set('company_email', t.company_email)
        rec.set('description', t.description)
        rec.set('content', t.content)
        app.save(rec)
      }
    }

    // 3. Coleção menu_permissions (Permissões por menu/página)
    let menuPermissionsCol
    try {
      menuPermissionsCol = app.findCollectionByNameOrId('menu_permissions')
    } catch (_) {
      menuPermissionsCol = new Collection({
        name: 'menu_permissions',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'role', type: 'text', required: true }, // 'admin', 'operador', 'vendedor', ou 'user_<id>'
          { name: 'user_id', type: 'text' },
          { name: 'menu_key', type: 'text', required: true }, // 'painel', 'clientes', 'financeiro', etc.
          { name: 'menu_name', type: 'text', required: true },
          { name: 'can_view', type: 'bool' }, // pode ver a tela
          { name: 'can_edit', type: 'bool' }, // pode editar/criar/excluir
          { name: 'visible_in_sidebar', type: 'bool' }, // visível no menu lateral
          { name: 'custom_notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_menu_perm_role_key ON menu_permissions (role, menu_key)'],
      })
      app.save(menuPermissionsCol)

      // Permissões padrão para operador/vendedor (admin tem tudo liberado por padrão)
      const defaultMenus = [
        { key: 'painel', name: 'Painel Geral' },
        { key: 'clientes', name: 'Clientes' },
        { key: 'financeiro', name: 'Módulo Financeiro' },
        { key: 'ordens_servico', name: 'Ordens de Serviço (OS)' },
        { key: 'propostas', name: 'Propostas de Serviço (PS)' },
        { key: 'itens', name: 'Itens de Catálogo / Estoque' },
        { key: 'movimentacoes', name: 'Movimentações de Estoque' },
        { key: 'busca', name: 'Busca Global' },
        { key: 'dizeres', name: 'Dizeres dos Documentos' },
        { key: 'permissoes', name: 'Permissões de Acesso' },
      ]

      for (const m of defaultMenus) {
        const rec = new Record(menuPermissionsCol)
        rec.set('role', 'operador')
        rec.set('menu_key', m.key)
        rec.set('menu_name', m.name)
        rec.set('can_view', true)
        rec.set('can_edit', m.key !== 'financeiro' && m.key !== 'permissoes')
        rec.set('visible_in_sidebar', true)
        app.save(rec)
      }
    }

    // 4. Enriquecer coleção service_orders com os campos espelho da proposta de serviço
    const soCol = app.findCollectionByNameOrId('service_orders')

    // Regras de acesso liberadas para leitura/escrita igual a service_proposals
    soCol.listRule = ''
    soCol.viewRule = ''
    soCol.createRule = '@request.auth.id != ""'
    soCol.updateRule = '@request.auth.id != ""'
    soCol.deleteRule = '@request.auth.id != ""'

    if (!soCol.fields.getByName('issue_date')) {
      soCol.fields.add(new DateField({ name: 'issue_date' }))
    }
    if (!soCol.fields.getByName('service_type')) {
      soCol.fields.add(new TextField({ name: 'service_type' }))
    }
    if (!soCol.fields.getByName('execution_deadline')) {
      soCol.fields.add(new TextField({ name: 'execution_deadline' }))
    }
    if (!soCol.fields.getByName('payment_term')) {
      soCol.fields.add(new TextField({ name: 'payment_term' }))
    }
    if (!soCol.fields.getByName('installments_data')) {
      soCol.fields.add(new JSONField({ name: 'installments_data' }))
    }
    if (!soCol.fields.getByName('attachments_data')) {
      soCol.fields.add(new JSONField({ name: 'attachments_data' }))
    }
    if (!soCol.fields.getByName('authorization_status')) {
      soCol.fields.add(new TextField({ name: 'authorization_status' }))
    }
    if (!soCol.fields.getByName('commercial_status')) {
      soCol.fields.add(new TextField({ name: 'commercial_status' }))
    }
    if (!soCol.fields.getByName('order_responsible')) {
      soCol.fields.add(new TextField({ name: 'order_responsible' }))
    }
    if (!soCol.fields.getByName('purchase_order_number')) {
      soCol.fields.add(new TextField({ name: 'purchase_order_number' }))
    }
    if (!soCol.fields.getByName('invoice_number')) {
      soCol.fields.add(new TextField({ name: 'invoice_number' }))
    }
    if (!soCol.fields.getByName('invoice_type')) {
      soCol.fields.add(new TextField({ name: 'invoice_type' }))
    }
    if (!soCol.fields.getByName('order_seq')) {
      soCol.fields.add(new NumberField({ name: 'order_seq', onlyInt: true }))
    }
    if (!soCol.fields.getByName('order_year')) {
      soCol.fields.add(new NumberField({ name: 'order_year', onlyInt: true }))
    }
    if (!soCol.fields.getByName('ref_proposal_number')) {
      soCol.fields.add(new TextField({ name: 'ref_proposal_number' }))
    }

    app.save(soCol)
  },
  (app) => {
    try {
      const cpCol = app.findCollectionByNameOrId('company_profile')
      app.delete(cpCol)
    } catch (_) {}

    try {
      const dtCol = app.findCollectionByNameOrId('document_texts')
      app.delete(dtCol)
    } catch (_) {}

    try {
      const mpCol = app.findCollectionByNameOrId('menu_permissions')
      app.delete(mpCol)
    } catch (_) {}
  },
)
