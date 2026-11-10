/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('webdesk_replies')

    // Adiciona campo 'attachments' para suporte a arquivos no chat interno
    collection.fields.add(
      new FileField({
        name: 'attachments',
        required: false,
        maxSelect: 5,
        maxSize: 10485760, // 10MB
        mimeTypes: [
          'application/pdf',
          'image/png',
          'image/jpeg',
          'image/webp',
          'image/gif',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'text/plain',
          'application/zip',
          'application/x-rar-compressed',
        ],
      }),
    )

    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('webdesk_replies')
    collection.fields.removeByName('attachments')
    app.save(collection)
  },
)
