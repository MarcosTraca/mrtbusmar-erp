migrate(
  (app) => {
    // 1. Adicionar campos de resposta do cliente à collection service_proposals
    const proposalsCol = app.findCollectionByNameOrId('service_proposals')

    if (!proposalsCol.fields.getByName('client_response')) {
      proposalsCol.fields.add(
        new SelectField({
          name: 'client_response',
          values: ['Aprovado', 'Não Aprovado'],
          maxSelect: 1,
        }),
      )
    }

    if (!proposalsCol.fields.getByName('client_response_date')) {
      proposalsCol.fields.add(
        new DateField({
          name: 'client_response_date',
        }),
      )
    }

    if (!proposalsCol.fields.getByName('rejection_reason')) {
      proposalsCol.fields.add(
        new TextField({
          name: 'rejection_reason',
        }),
      )
    }

    if (!proposalsCol.fields.getByName('client_response_ip')) {
      proposalsCol.fields.add(
        new TextField({
          name: 'client_response_ip',
        }),
      )
    }

    // Regra de update pública para permitir que a tela pública /p/:token registre a resposta do cliente
    proposalsCol.updateRule = ''
    app.save(proposalsCol)

    // 2. Expandir tipos de notificação em notifications
    const notifCol = app.findCollectionByNameOrId('notifications')
    const typeField = notifCol.fields.getByName('type')
    if (typeField) {
      notifCol.fields.removeByName('type')
      notifCol.fields.add(
        new SelectField({
          name: 'type',
          required: true,
          values: [
            'proposal_viewed',
            'proposal_rated',
            'proposal_approved',
            'proposal_rejected',
            'proposal_sent_whatsapp',
            'proposal_sent_email',
            'order_sent_whatsapp',
            'order_sent_email',
            'system',
          ],
          maxSelect: 1,
        }),
      )
      app.save(notifCol)
    }

    // 3. Atualizar o dizer unificado 'envio_proposta' e outros dizeres removendo menções a "valor do material" e "material fornecido com certificado"
    // e incluindo os links/símbolos de resposta Aprovado (verde, ✅) e Não Aprovado (vermelho, ❌)
    try {
      const docTextsCol = app.findCollectionByNameOrId('document_texts')
      let proposalUnified
      try {
        proposalUnified = app.findFirstRecordByFilter('document_texts', "key = 'envio_proposta'")
      } catch (_) {}

      const updatedUnifiedContent =
        'Olá, *{cliente}*! Tudo bem?\n\n' +
        'Segue a sua Proposta de Serviço da *MRT Busmar (Corte e Dobra de Chapas RJ)*:\n\n' +
        '🔗 *Acesse sua proposta completa pelo link:* \n{link_proposta}\n\n' +
        '📄 *Proposta nº:* {numero}\n' +
        '🗓 *Validade da Proposta:* {validade}\n' +
        '⏱ *Prazo de Execução:* {prazo}\n' +
        '💳 *Condição de Pagamento:* {condicao_pagamento}\n\n' +
        '*Itens e Serviços:*\n{itens}\n\n' +
        '💰 *Valor Total:* *{total}*\n\n' +
        '{observacoes}\n' +
        '⭐ *Avalie nosso atendimento:*\n{link_avaliacao}\n\n' +
        'Para confirmar seu pedido, clique em uma das opções abaixo:\n' +
        '✅ *Aprovado:* {link_aprovado}\n' +
        '❌ *Não Aprovado:* {link_rejeitado}\n\n' +
        'Ficamos à disposição para esclarecer qualquer dúvida!\n\n' +
        'Atenciosamente,\n*{colaborador}* · MRT Busmar\nWhatsApp: (21) 97993-0116'

      if (proposalUnified) {
        let content = proposalUnified.getString('content') || ''
        // Remove quaisquer menções legadas
        content = content
          .replace(/valor do material/gi, '')
          .replace(/material fornecido com certificado de qualidade de usina\.?/gi, '')
          .replace(/material fornecido com certificado de qualidade\.?/gi, '')
          .replace(/material fornecido com certificado de usina\.?/gi, '')
          .replace(/material fornecido com certificado\.?/gi, '')

        // Se ainda tinha as checkboxes estáticas antigas, substitui pelas opções com links
        if (content.includes('[  ] *Aprovado*') || content.includes('[  ] Aprovado')) {
          content = content
            .replace(/\[\s*\]\s*\*?Aprovado\*?/g, '✅ *Aprovado:* {link_aprovado}')
            .replace(/\[\s*\]\s*\*?Não Aprovado\*?/g, '❌ *Não Aprovado:* {link_rejeitado}')
        } else if (!content.includes('{link_aprovado}')) {
          // Se não possui, aplica o template enriquecido
          content = updatedUnifiedContent
        }

        proposalUnified.set('content', content)
        app.save(proposalUnified)
      } else {
        const recUnified = new Record(docTextsCol)
        recUnified.set('key', 'envio_proposta')
        recUnified.set('title', 'Envio Proposta (WhatsApp & E-mail)')
        recUnified.set('category', 'whatsapp')
        recUnified.set('company_phone', '(21) 97993-0116')
        recUnified.set('company_email', 'vendas@mrtbusmar.com.br')
        recUnified.set(
          'description',
          'Mensagem unificada de envio da proposta para o cliente por WhatsApp e E-mail comercial com opções de aprovação.',
        )
        recUnified.set('content', updatedUnifiedContent)
        app.save(recUnified)
      }

      // Limpar menções em outros document_texts se existirem
      const allTexts = app.findRecordsByFilter('document_texts', "id != ''", 'created', 100, 0)
      for (let i = 0; i < allTexts.length; i++) {
        const t = allTexts[i]
        let c = t.getString('content') || ''
        if (c.match(/valor do material/i) || c.match(/material fornecido com certificado/i)) {
          c = c
            .replace(/valor do material/gi, '')
            .replace(/material fornecido com certificado de qualidade de usina\.?/gi, '')
            .replace(/material fornecido com certificado de qualidade\.?/gi, '')
            .replace(/material fornecido com certificado de usina\.?/gi, '')
            .replace(/material fornecido com certificado\.?/gi, '')
          t.set('content', c.trim())
          app.save(t)
        }
      }
    } catch (e) {
      console.log('Migration 0031 document_texts note:', e)
    }
  },
  (app) => {
    try {
      const proposalsCol = app.findCollectionByNameOrId('service_proposals')
      if (proposalsCol.fields.getByName('client_response')) {
        proposalsCol.fields.removeByName('client_response')
      }
      if (proposalsCol.fields.getByName('client_response_date')) {
        proposalsCol.fields.removeByName('client_response_date')
      }
      if (proposalsCol.fields.getByName('rejection_reason')) {
        proposalsCol.fields.removeByName('rejection_reason')
      }
      if (proposalsCol.fields.getByName('client_response_ip')) {
        proposalsCol.fields.removeByName('client_response_ip')
      }
      app.save(proposalsCol)
    } catch (_) {}
  },
)
