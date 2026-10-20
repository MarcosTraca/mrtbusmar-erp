migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('document_texts')

    // Verifica se já existe nota com a chave 'aniversariantes'
    try {
      app.findFirstRecordByData('document_texts', 'key', 'aniversariantes')
    } catch (_) {
      const record = new Record(collection, {
        key: 'aniversariantes',
        title: 'Mensagens para Aniversariantes',
        category: 'geral',
        content:
          'Sugestões de felicitações prontas para envio aos aniversariantes (clientes, compradores e parceiros). Você pode copiar cada frase diretamente para o WhatsApp ou editar o texto livremente conforme a necessidade:\n\n' +
          '• Sugestão 1:\nFeliz aniversário! Que este novo ciclo seja repleto de saúde, alegria e conquistas. Equipe MRT Busmar 🎉\n\n' +
          '• Sugestão 2:\nParabéns pelo seu dia! Agradecemos a parceria e desejamos muito sucesso. MRT Busmar\n\n' +
          '• Sugestão 3:\nHoje é seu dia! Feliz aniversário e que venham muitos anos de realizações. Equipe MRT Busmar 🎂\n\n' +
          '• Sugestão 4:\nFeliz aniversário! É uma alegria ter você como parceiro. Bem-estar, prosperidade e muitas vitórias. MRT Busmar',
        is_active: true,
      })
      app.save(record)
    }
  },
  (app) => {
    try {
      const record = app.findFirstRecordByData('document_texts', 'key', 'aniversariantes')
      app.delete(record)
    } catch (_) {
      // ignora
    }
  },
)
