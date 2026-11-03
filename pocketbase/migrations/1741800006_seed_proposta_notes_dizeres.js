migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('document_texts')

    const defaultNotes =
      '• Tolerâncias de corte e dobra conforme norma ABNT/ISO 9013.\n' +
      '• Material fornecido pelo cliente sujeito a conferência dimensional no recebimento.\n' +
      '• Proposta válida conforme prazo e condições estipulados nesta ficha.'

    try {
      const rec = app.findFirstRecordByData('document_texts', 'key', 'dizeres_gerais_proposta')
      if (rec) {
        const cur = (rec.getString('content') || '').trim()
        if (!cur) {
          rec.set('content', defaultNotes)
          app.save(rec)
        }
      } else {
        const newRec = new Record(collection, {
          key: 'dizeres_gerais_proposta',
          title: 'Dizeres Padrão da Proposta',
          category: 'proposta',
          description:
            'Notas e condições gerais pré-determinadas para propostas de serviço (WhatsApp e E-mail)',
          content: defaultNotes,
          company_phone: '(21) 97993-0116',
          company_email: 'vendas@mrtbusmar.com.br',
        })
        app.save(newRec)
      }
    } catch (_) {
      // Ignora erro se não encontrar
    }
  },
  (app) => {
    // Reversão opcional
  },
)
