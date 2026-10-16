/// <reference types="vite/client" />

/**
 * Migration 0018: Cadastra dizer padrão para Finalização/Conclusão de Ordem de Serviço
 */
migrate(
  (app) => {
    try {
      const docTextsCol = app.findCollectionByNameOrId('document_texts')
      // Verifica se já existe
      try {
        const existing = app.findFirstRecordByFilter(
          'document_texts',
          "key = 'os_finalizada_notificacao'",
        )
        if (existing) return
      } catch (_) {}

      const rec = new Record(docTextsCol)
      rec.set('key', 'os_finalizada_notificacao')
      rec.set('title', 'Notificação de OS Finalizada (WhatsApp / E-mail)')
      rec.set('category', 'whatsapp')
      rec.set('company_phone', '(21) 97993-0116')
      rec.set('company_email', 'vendas@mrtbusmar.com.br')
      rec.set(
        'description',
        'Mensagem automática para o cliente informando conclusão e liberação da Ordem de Serviço para entrega/retirada.',
      )
      rec.set(
        'content',
        'Olá, *{cliente}*! Tudo bem?\n\n' +
          'Informamos que a sua *Ordem de Serviço (OS)* foi *FINALIZADA* e está pronta na *MRT Busmar (Corte e Dobra de Chapas RJ)*! 🛠️✨\n\n' +
          '📄 *Ordem de Serviço:* {numero}\n' +
          '⚙️ *Tipo de Produção:* {tipo_producao}\n' +
          '⏱️ *Prazo / Situação:* {prazo}\n\n' +
          '*Itens Concluídos:*\n{itens}\n\n' +
          '💰 *Valor Total:* *{total}*\n\n' +
          '{observacoes}\n' +
          'As peças já estão disponíveis para retirada ou despacho conforme alinhamento com a nossa expedição.\n\n' +
          'Agradecemos pela parceria!\n\n' +
          'Atenciosamente,\n*{colaborador}* · MRT Busmar\nWhatsApp: (21) 97993-0116',
      )
      app.save(rec)
    } catch (err) {
      console.log('Migration 0018 note:', err)
    }
  },
  (app) => {
    try {
      const existing = app.findFirstRecordByFilter(
        'document_texts',
        "key = 'os_finalizada_notificacao'",
      )
      if (existing) {
        app.delete(existing)
      }
    } catch (_) {}
  },
)
