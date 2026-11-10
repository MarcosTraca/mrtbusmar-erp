/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Ampliar webdesk_tickets com campos de integração WhatsApp e contato
    const ticketsCol = app.findCollectionByNameOrId('webdesk_tickets')
    if (ticketsCol) {
      if (!ticketsCol.fields.getByName('origin')) {
        ticketsCol.fields.add(
          new SelectField({
            name: 'origin',
            values: ['interno', 'whatsapp', 'email', 'sistema'],
            maxSelect: 1,
            required: false,
          }),
        )
      }
      if (!ticketsCol.fields.getByName('whatsapp_contact_phone')) {
        ticketsCol.fields.add(new TextField({ name: 'whatsapp_contact_phone' }))
      }
      if (!ticketsCol.fields.getByName('whatsapp_contact_name')) {
        ticketsCol.fields.add(new TextField({ name: 'whatsapp_contact_name' }))
      }
      app.save(ticketsCol)
    }

    // 2. Ampliar webdesk_replies com suporte a áudio, quotes, encaminhamento, ticks e WhatsApp
    const repliesCol = app.findCollectionByNameOrId('webdesk_replies')
    if (repliesCol) {
      if (!repliesCol.fields.getByName('reply_type')) {
        repliesCol.fields.add(
          new SelectField({
            name: 'reply_type',
            values: ['text', 'audio', 'file', 'system', 'whatsapp_in', 'whatsapp_out'],
            maxSelect: 1,
            required: false,
          }),
        )
      }
      if (!repliesCol.fields.getByName('audio_duration')) {
        repliesCol.fields.add(new NumberField({ name: 'audio_duration' }))
      }
      if (!repliesCol.fields.getByName('quote_reply_id')) {
        repliesCol.fields.add(new TextField({ name: 'quote_reply_id' }))
      }
      if (!repliesCol.fields.getByName('quote_author')) {
        repliesCol.fields.add(new TextField({ name: 'quote_author' }))
      }
      if (!repliesCol.fields.getByName('quote_message')) {
        repliesCol.fields.add(new TextField({ name: 'quote_message' }))
      }
      if (!repliesCol.fields.getByName('is_forwarded')) {
        repliesCol.fields.add(new BoolField({ name: 'is_forwarded' }))
      }
      if (!repliesCol.fields.getByName('forwarded_from')) {
        repliesCol.fields.add(new TextField({ name: 'forwarded_from' }))
      }
      if (!repliesCol.fields.getByName('delivery_status')) {
        repliesCol.fields.add(
          new SelectField({
            name: 'delivery_status',
            values: ['sending', 'sent', 'delivered', 'read'],
            maxSelect: 1,
            required: false,
          }),
        )
      }
      if (!repliesCol.fields.getByName('read_at')) {
        repliesCol.fields.add(new DateField({ name: 'read_at' }))
      }

      // Adiciona audio mimeTypes ao campo attachments
      const attField = repliesCol.fields.getByName('attachments')
      if (attField && attField.mimeTypes) {
        const audioMimes = [
          'audio/webm',
          'audio/ogg',
          'audio/mp4',
          'audio/mpeg',
          'audio/wav',
          'audio/aac',
          'audio/x-m4a',
        ]
        const currentMimes = attField.mimeTypes || []
        const merged = Array.from(new Set([...currentMimes, ...audioMimes]))
        attField.mimeTypes = merged
      }

      app.save(repliesCol)
    }
  },
  (app) => {
    const ticketsCol = app.findCollectionByNameOrId('webdesk_tickets')
    if (ticketsCol) {
      if (ticketsCol.fields.getByName('origin')) ticketsCol.fields.removeByName('origin')
      if (ticketsCol.fields.getByName('whatsapp_contact_phone'))
        ticketsCol.fields.removeByName('whatsapp_contact_phone')
      if (ticketsCol.fields.getByName('whatsapp_contact_name'))
        ticketsCol.fields.removeByName('whatsapp_contact_name')
      app.save(ticketsCol)
    }

    const repliesCol = app.findCollectionByNameOrId('webdesk_replies')
    if (repliesCol) {
      if (repliesCol.fields.getByName('reply_type')) repliesCol.fields.removeByName('reply_type')
      if (repliesCol.fields.getByName('audio_duration'))
        repliesCol.fields.removeByName('audio_duration')
      if (repliesCol.fields.getByName('quote_reply_id'))
        repliesCol.fields.removeByName('quote_reply_id')
      if (repliesCol.fields.getByName('quote_author'))
        repliesCol.fields.removeByName('quote_author')
      if (repliesCol.fields.getByName('quote_message'))
        repliesCol.fields.removeByName('quote_message')
      if (repliesCol.fields.getByName('is_forwarded'))
        repliesCol.fields.removeByName('is_forwarded')
      if (repliesCol.fields.getByName('forwarded_from'))
        repliesCol.fields.removeByName('forwarded_from')
      if (repliesCol.fields.getByName('delivery_status'))
        repliesCol.fields.removeByName('delivery_status')
      if (repliesCol.fields.getByName('read_at')) repliesCol.fields.removeByName('read_at')
      app.save(repliesCol)
    }
  },
)
