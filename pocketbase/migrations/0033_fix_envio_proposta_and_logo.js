migrate(
  (app) => {
    // 1. Limpar logo quebrada no cadastro company_profile
    try {
      const cpRecords = app.findRecordsByFilter('company_profile', "id != ''", 'created', 50, 0)
      for (let i = 0; i < cpRecords.length; i++) {
        const cp = cpRecords[i]
        const logo = cp.getString('logo') || ''
        if (logo === 'logo_mrt_wb9aonkrl2.jpg' || logo.includes('wb9aonkrl2')) {
          cp.set('logo', '')
          app.save(cp)
        }
      }
    } catch (e) {
      console.log('Migration 0033 company_profile logo fix notice:', e)
    }

    // 2. Atualizar document_texts (envio_proposta e demais dizeres)
    try {
      const docTextsCol = app.findCollectionByNameOrId('document_texts')
      let proposalUnified
      try {
        proposalUnified = app.findFirstRecordByFilter('document_texts', "key = 'envio_proposta'")
      } catch (_) {}

      const cleanUnifiedContent =
        'Olá, *{cliente}*! Tudo bem?\n\n' +
        'Segue a sua Proposta de Serviço da *MRT Busmar*:\n\n' +
        '🔗 *Acesse sua proposta completa pelo link:* \n{link_proposta}\n\n' +
        '📄 *Proposta nº:* {numero}\n' +
        '🗓 *Validade da Proposta:* {validade}\n' +
        '⏱ *Prazo de Execução:* {prazo}\n' +
        '💳 *Condição de Pagamento:* {condicao_pagamento}\n\n' +
        '*Itens e Serviços:*\n{itens}\n\n' +
        '{observacoes}\n' +
        '⭐ *Avalie nosso atendimento:*\n{link_avaliacao}\n\n' +
        'Para confirmar seu pedido, clique em uma das opções abaixo:\n' +
        '✅ *Aprovado:* {link_aprovado}\n' +
        '❌ *Não Aprovado:* {link_rejeitado}\n\n' +
        'Ficamos à disposição para esclarecer qualquer dúvida!\n\n' +
        'Atenciosamente,\n*{colaborador}* · MRT Busmar\nWhatsApp: {telefone}'

      if (proposalUnified) {
        proposalUnified.set('title', 'Envio Proposta')
        proposalUnified.set(
          'description',
          'Mensagem padrão para envio da proposta de serviço ao cliente com botões de aprovação.',
        )
        let c = proposalUnified.getString('content') || ''
        // Limpeza cirúrgica
        c = c
          .replace(/\(Corte e Dobra de Chapas RJ\)/g, '')
          .replace(/Corte e Dobra de Chapas RJ/g, '')
          .replace(/Serviços de corte e dobra de precisão conforme desenho técnico\.?/gi, '')
          .replace(/conforme desenho técnico\.?/gi, '')
          .replace(/💰\s*\*Valor Total:\*\s*\*\{total\}\*\n\n/g, '')
          .replace(/💰\s*\*Valor Total:\*\s*\{total\}\n\n/g, '')
          .replace(/\*Valor Total:\*\s*\*\{total\}\*/g, '')
          .replace(/valor do material/gi, '')
          .replace(/material fornecido com certificado[^\n]*/gi, '')

        // Se o template ficou incompleto ou continha erros, aplica o padrão limpo com marcadores
        if (!c.includes('{link_aprovado}') || !c.includes('{link_proposta}')) {
          c = cleanUnifiedContent
        } else {
          // Garante telefone dinâmico
          c = c.replace(/WhatsApp:\s*\(21\)\s*97993-0116/g, 'WhatsApp: {telefone}')
        }

        proposalUnified.set('content', c.trim())
        app.save(proposalUnified)
      } else {
        const recUnified = new Record(docTextsCol)
        recUnified.set('key', 'envio_proposta')
        recUnified.set('title', 'Envio Proposta')
        recUnified.set('category', 'whatsapp')
        recUnified.set('company_phone', '(21) 97993-0116')
        recUnified.set('company_email', 'vendas@mrtbusmar.com.br')
        recUnified.set(
          'description',
          'Mensagem padrão para envio da proposta de serviço ao cliente com botões de aprovação.',
        )
        recUnified.set('content', cleanUnifiedContent)
        app.save(recUnified)
      }

      // 3. Limpar todos os outros document_texts de resquícios de textos indesejados
      const allTexts = app.findRecordsByFilter('document_texts', "id != ''", 'created', 100, 0)
      for (let i = 0; i < allTexts.length; i++) {
        const t = allTexts[i]
        let c = t.getString('content') || ''
        let title = t.getString('title') || ''
        let desc = t.getString('description') || ''
        let changed = false

        if (title.includes('(WhatsApp & E-mail)')) {
          title = title.replace(/\(WhatsApp & E-mail\)/g, '').trim()
          t.set('title', title)
          changed = true
        }

        if (desc.includes('(WhatsApp & E-mail)') || desc.includes('WhatsApp e E-mail')) {
          desc = desc.replace(/WhatsApp e E-mail comercial/g, 'WhatsApp').trim()
          t.set('description', desc)
          changed = true
        }

        if (
          c.includes('(Corte e Dobra de Chapas RJ)') ||
          c.includes('Serviços de corte e dobra de precisão conforme desenho técnico')
        ) {
          c = c
            .replace(/\(Corte e Dobra de Chapas RJ\)/g, '')
            .replace(/Corte e Dobra de Chapas RJ/g, '')
            .replace(/Serviços de corte e dobra de precisão conforme desenho técnico\.?/gi, '')
          t.set('content', c.trim())
          changed = true
        }

        if (changed) {
          app.save(t)
        }
      }
    } catch (e) {
      console.log('Migration 0033 document_texts notice:', e)
    }
  },
  (app) => {
    // Revert opcional
  },
)
