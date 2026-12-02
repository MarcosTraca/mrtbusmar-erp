/**
 * 0.0.1086 — Campo "Link de avaliação do Google" no cadastro da empresa.
 *
 * Cria a coluna google_review_url (text) na coleção company_profile e grava
 * o link real da MRT Busmar em TODOS os registros existentes que estejam
 * com o campo vazio (preenchimento pedido pelo usuário).
 *
 * Roda em banco vazio (no-op: nenhuma linha para preencher) e é idempotente:
 * hasField via fields.getByName testa null (getByName NÃO lança no Goja).
 */
migrate(
  (app) => {
    const LINK = 'https://g.page/r/CRaeEkRcD7nKEAI/review'

    const col = app.findCollectionByNameOrId('company_profile')
    if (!col.fields.getByName('google_review_url')) {
      col.fields.add(new TextField({ name: 'google_review_url', max: 500 }))
      app.save(col)
      console.log('[1767400001] coluna google_review_url criada em company_profile')
    }

    let filled = 0
    const records = app.findRecordsByFilter('company_profile', '', '-created', 100, 0)
    for (const rec of records) {
      if (!rec.getString('google_review_url')) {
        rec.set('google_review_url', LINK)
        app.save(rec)
        filled++
      }
    }
    console.log('[1767400001] registros preenchidos com o link de avaliação:', filled)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('company_profile')
    if (col.fields.getByName('google_review_url')) {
      col.fields.removeByName('google_review_url')
      app.save(col)
    }
  },
)
