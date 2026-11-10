/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('webdesk_replies')
    const field = collection.fields.getByName('attachments')
    if (field) {
      // Amplia mimeTypes para incluir arquivos CAD (.dxf, .dwg) e tipos genéricos
      field.mimeTypes = [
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
        // DXF e DWG
        'image/vnd.dxf',
        'image/x-dwg',
        'image/vnd.dwg',
        'application/dxf',
        'application/x-dxf',
        'application/acad',
        'application/x-acad',
        'application/autocad_dwg',
        'application/dwg',
        'application/x-dwg',
        'application/octet-stream',
      ]
      app.save(collection)
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('webdesk_replies')
    const field = collection.fields.getByName('attachments')
    if (field) {
      field.mimeTypes = [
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
      ]
      app.save(collection)
    }
  },
)
