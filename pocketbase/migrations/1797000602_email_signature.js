/// <reference path="../pb_data/types.d.ts" />
// 0.0.1394 — Assinatura de e-mail institucional
// company_profile: sig_logo, sig_qrcode (files), sig_whatsapp_message,
// sig_footer_environmental, sig_footer_confidentiality (texts).
// sellers: extension (ramal), cellphone.
// Sem require() — o runtime Goja do PocketBase não suporta módulos node.
// getByName() devolve null quando o campo não existe (não lança erro).
migrate(
  (app) => {
    const addIfMissing = (collection, field) => {
      if (collection.fields.getByName(field.name)) return
      collection.fields.add(field)
    }

    // --- company_profile ---
    const companyProfile = app.findCollectionByNameOrId('company_profile')
    addIfMissing(companyProfile, new TextField({ name: 'sig_whatsapp_message', required: false }))
    addIfMissing(
      companyProfile,
      new TextField({ name: 'sig_footer_environmental', required: false }),
    )
    addIfMissing(
      companyProfile,
      new TextField({ name: 'sig_footer_confidentiality', required: false }),
    )
    addIfMissing(
      companyProfile,
      new FileField({
        name: 'sig_logo',
        required: false,
        maxSelect: 1,
        maxSize: 5242880,
        mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
      }),
    )
    addIfMissing(
      companyProfile,
      new FileField({
        name: 'sig_qrcode',
        required: false,
        maxSelect: 1,
        maxSize: 5242880,
        mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
      }),
    )
    app.save(companyProfile)

    // Valores iniciais dos rodapés (só na primeira execução)
    const profiles = app.findRecordsByFilter('company_profile', 'id != ""', '-created', 1, 0)
    if (profiles.length > 0) {
      const p = profiles[0]
      let dirty = false
      if (!p.getString('sig_footer_environmental')) {
        p.set(
          'sig_footer_environmental',
          'Antes de imprimir pense no seu compromisso com o meio ambiente. Esta mensagem pode conter informação confidencial e/ou privilegiada. Se você não for o destinatário, não está autorizada pelo remetente e, portanto, não deverá, em nenhuma hipótese, usar, copiar ou divulgar as informações nela contidas ou tomar qualquer ação baseada nessas informações. Se você recebeu esta mensagem por engano, por favor, avise imediatamente o remetente, respondendo o e-mail, e em seguida apague-o.',
        )
        dirty = true
      }
      if (!p.getString('sig_footer_confidentiality')) {
        p.set(
          'sig_footer_confidentiality',
          'Esclarecemos que a leitura, exame, retransmissão, divulgação, distribuição, cópia ou outro uso desta mensagem por pessoas ou entidades que não sejam o destinatário, constitui obtenção de informação por meio ilícito e configura crime previsto na legislação brasileira.',
        )
        dirty = true
      }
      if (dirty) app.save(p)
    }

    // --- sellers: extension (ramal) e cellphone ---
    const sellers = app.findCollectionByNameOrId('sellers')
    addIfMissing(sellers, new TextField({ name: 'extension', required: false }))
    addIfMissing(sellers, new TextField({ name: 'cellphone', required: false }))
    app.save(sellers)
  },
  (app) => {
    // rollback — remove apenas o que esta migração cria
    const removeByName = (collection, name) => {
      if (collection.fields.getByName(name)) collection.fields.removeByName(name)
    }
    const companyProfile = app.findCollectionByNameOrId('company_profile')
    removeByName(companyProfile, 'sig_logo')
    removeByName(companyProfile, 'sig_qrcode')
    removeByName(companyProfile, 'sig_whatsapp_message')
    removeByName(companyProfile, 'sig_footer_environmental')
    removeByName(companyProfile, 'sig_footer_confidentiality')
    app.save(companyProfile)

    const sellers = app.findCollectionByNameOrId('sellers')
    removeByName(sellers, 'extension')
    removeByName(sellers, 'cellphone')
    app.save(sellers)
  },
)
