/// <reference types="vite/client" />

/**
 * Migration 0030:
 * 1. Cria a coleção 'banks' (Cadastro de Bancos):
 *    - name (texto, obrigatório)
 *    - logo (file/imagem)
 *    - bank_number (texto - nº do banco)
 *    - agency (texto - nº da agência)
 *    - account (texto - nº da conta bancária)
 *    - pix_key_type (select: CPF, CNPJ, Telefone, E-mail, Aleatória)
 *    - pix_key (texto)
 *    - created, updated (autodate)
 *
 * 2. Atualiza os dizeres em 'document_texts':
 *    - Cria/atualiza o dizer unificado 'envio_proposta' (Envio de Proposta - WhatsApp & E-mail)
 *    - Remove/mantém idempotente os legados 'whatsapp_proposta' e 'email_proposta' migrando para 'envio_proposta'
 *    - Cria o novo dizer 'envio_notas' (Envio Notas - texto adicional/observação para envio de notas fiscais/arquivos do Financeiro)
 */
migrate(
  (app) => {
    // 1. Coleção 'banks'
    let banksCol
    try {
      banksCol = app.findCollectionByNameOrId('banks')
    } catch (_) {
      banksCol = new Collection({
        name: 'banks',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'name', type: 'text', required: true },
          {
            name: 'logo',
            type: 'file',
            maxSelect: 1,
            maxSize: 5242880,
            mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'],
          },
          { name: 'bank_number', type: 'text' },
          { name: 'agency', type: 'text' },
          { name: 'account', type: 'text' },
          {
            name: 'pix_key_type',
            type: 'select',
            values: ['CPF', 'CNPJ', 'Telefone', 'E-mail', 'Aleatória'],
            maxSelect: 1,
          },
          { name: 'pix_key', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_banks_name ON banks (name)'],
      })
      app.save(banksCol)
    }

    // 2. Dizeres em document_texts
    try {
      const docTextsCol = app.findCollectionByNameOrId('document_texts')

      // 2a. Unificação: 'envio_proposta'
      let proposalUnified
      try {
        proposalUnified = app.findFirstRecordByFilter('document_texts', "key = 'envio_proposta'")
      } catch (_) {}

      // Se não existe 'envio_proposta', cria a partir do whatsapp_proposta ou com o texto padrão rico
      if (!proposalUnified) {
        let sourceContent =
          'Olá, *{cliente}*! Tudo bem?\n\n' +
          'Segue a sua Proposta de Serviço da *MRT Busmar (Corte e Dobra de Chapas RJ)*:\n\n' +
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
          'Atenciosamente,\n*{colaborador}* · MRT Busmar\nWhatsApp: (21) 97993-0116'

        try {
          const oldWa = app.findFirstRecordByFilter('document_texts', "key = 'whatsapp_proposta'")
          if (oldWa && oldWa.getString('content')) {
            sourceContent = oldWa.getString('content')
          }
        } catch (_) {}

        const recUnified = new Record(docTextsCol)
        recUnified.set('key', 'envio_proposta')
        recUnified.set('title', 'Envio Proposta (WhatsApp & E-mail)')
        recUnified.set('category', 'whatsapp') // categorizado no canal de envio direto (WhatsApp & E-mail)
        recUnified.set('company_phone', '(21) 97993-0116')
        recUnified.set('company_email', 'vendas@mrtbusmar.com.br')
        recUnified.set(
          'description',
          'Mensagem unificada de envio da proposta para o cliente por WhatsApp e E-mail comercial.',
        )
        recUnified.set('content', sourceContent)
        app.save(recUnified)
      }

      // 2b. Novo dizer: 'envio_notas' (Observação / texto adicional para envio de notas fiscais/arquivos do Financeiro)
      let notesDoc
      try {
        notesDoc = app.findFirstRecordByFilter('document_texts', "key = 'envio_notas'")
      } catch (_) {}

      if (!notesDoc) {
        const recNotes = new Record(docTextsCol)
        recNotes.set('key', 'envio_notas')
        recNotes.set('title', 'Envio Notas (Observação de Faturamento)')
        recNotes.set('category', 'proposta') // tipo observação/texto livre
        recNotes.set('company_phone', '(21) 97993-0116')
        recNotes.set('company_email', 'financeiro@mrtbusmar.com.br')
        recNotes.set(
          'description',
          'Texto livre / observação adicional utilizado no envio de notas fiscais, boletos e arquivos do Financeiro.',
        )
        recNotes.set(
          'content',
          'Prezado cliente, informamos que os documentos fiscais e arquivos em anexo foram emitidos conforme os serviços executados. ' +
            'Solicitamos conferência e programação do pagamento até a data do vencimento acordada. ' +
            'Em caso de dúvidas financeiras ou divergências, favor contatar nosso setor de faturamento.\n\n' +
            'Atenciosamente,\n{colaborador} · Departamento Financeiro MRT Busmar',
        )
        app.save(recNotes)
      }

      // 2c. Remover registros legados separados (whatsapp_proposta e email_proposta) para consolidar em envio_proposta
      try {
        const oldWa = app.findFirstRecordByFilter('document_texts', "key = 'whatsapp_proposta'")
        if (oldWa) app.delete(oldWa)
      } catch (_) {}

      try {
        const oldMail = app.findFirstRecordByFilter('document_texts', "key = 'email_proposta'")
        if (oldMail) app.delete(oldMail)
      } catch (_) {}
    } catch (err) {
      console.log('Migration 0030 document_texts note:', err)
    }
  },
  (app) => {
    try {
      const banksCol = app.findCollectionByNameOrId('banks')
      app.delete(banksCol)
    } catch (_) {}

    try {
      const rec = app.findFirstRecordByFilter('document_texts', "key = 'envio_notas'")
      if (rec) app.delete(rec)
    } catch (_) {}

    try {
      const rec = app.findFirstRecordByFilter('document_texts', "key = 'envio_proposta'")
      if (rec) app.delete(rec)
    } catch (_) {}
  },
)
