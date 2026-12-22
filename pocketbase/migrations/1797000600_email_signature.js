const { $os } = require('pocketbase')
migrate(
  (db) => {
    const company = $os.collection.findByNameOrError('company_profile')
    company.fields.add(
      new $fields.FileField({
        name: 'sig_logo',
        maxSelect: 1,
        maxSize: 5242880,
        mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      }),
    )
    company.fields.add(
      new $fields.FileField({
        name: 'sig_qrcode',
        maxSelect: 1,
        maxSize: 5242880,
        mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      }),
    )
    company.fields.add(
      new $fields.TextField({
        name: 'sig_whatsapp_message',
      }),
    )
    company.fields.add(
      new $fields.TextField({
        name: 'sig_footer_environmental',
      }),
    )
    company.fields.add(
      new $fields.TextField({
        name: 'sig_footer_confidentiality',
      }),
    )
    company.save()

    const sellers = $os.collection.findByNameOrError('sellers')
    sellers.fields.add(new $fields.TextField({ name: 'extension' }))
    sellers.fields.add(new $fields.TextField({ name: 'cellphone' }))
    sellers.save()
  },
  (db) => {
    // Reversão: remove os campos criados
    try {
      const company = $os.collection.findByNameOrError('company_profile')
      for (const name of [
        'sig_logo',
        'sig_qrcode',
        'sig_whatsapp_message',
        'sig_footer_environmental',
        'sig_footer_confidentiality',
      ]) {
        const f = company.fields.getByName(name)
        if (f) company.fields.removeByName(name)
      }
      company.save()
    } catch {}
    try {
      const sellers = $os.collection.findByNameOrError('sellers')
      for (const name of ['extension', 'cellphone']) {
        const f = sellers.fields.getByName(name)
        if (f) sellers.fields.removeByName(name)
      }
      sellers.save()
    } catch {}
  },
)
