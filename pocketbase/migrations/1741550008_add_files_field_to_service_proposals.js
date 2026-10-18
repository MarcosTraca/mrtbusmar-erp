migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('service_proposals')
    if (!collection.fields.getByName('files')) {
      collection.fields.add(
        new FileField({
          name: 'files',
          maxSelect: 20,
          maxSize: 52428800, // 50MB
          mimeTypes: [
            'application/pdf',
            'image/png',
            'image/jpeg',
            'image/webp',
            'application/zip',
            'application/x-zip-compressed',
            'application/octet-stream',
            'image/vnd.dwg',
            'image/vnd.dxf',
          ],
        }),
      )
      app.save(collection)
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('service_proposals')
    const field = collection.fields.getByName('files')
    if (field) {
      collection.fields.removeByName('files')
      app.save(collection)
    }
  },
)
