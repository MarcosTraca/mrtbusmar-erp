/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1431 — Imagem + desenho técnico no cadastro de PRODUTOS E SERVIÇOS (items).
 *
 * O usuário pediu: no item cadastrado, poder incluir uma IMAGEM ao lado da
 * descrição e anexar um DESENHO TÉCNICO (arquivo). A collection `items` não
 * tinha nenhum campo de arquivo — a migração cria os dois, idempotente:
 *  - image: file single, imagem (jpg/png/webp), até 5MB — aparece ao lado da
 *    descrição no formulário, na listagem e na impressão do catálogo;
 *  - technical_drawing: file single, qualquer arquivo técnico até 10MB
 *    (pdf, dwg, dxf, imagens...) — anexo acessível na visualização do item.
 *
 * Campos de arquivo do PocketBase recebem upload via multipart (files do
 * registro); a URL pública sai de pb.files.getUrl(record, filename) — ABSOLUTA,
 * apontando para o servidor do banco (padrão já usado nos anexos da PS/OS).
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('items')
    let changed = false

    if (!col.fields.getByName('image')) {
      col.fields.add(
        new FileField({
          name: 'image',
          maxSelect: 1,
          maxSize: 5242880, // 5MB
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        }),
      )
      changed = true
    }

    if (!col.fields.getByName('technical_drawing')) {
      col.fields.add(
        new FileField({
          name: 'technical_drawing',
          maxSelect: 1,
          maxSize: 10485760, // 10MB
          // Desenho técnico: PDF e imagens são os formatos que o app sabe
          // exibir; DWG/DXF e CAD genérico entram como octet-stream.
          mimeTypes: [
            'application/pdf',
            'image/jpeg',
            'image/png',
            'image/webp',
            'image/vnd.dwg',
            'image/x-dwg',
            'application/dwg',
            'image/vnd.dxf',
            'application/dxf',
            'application/octet-stream',
          ],
        }),
      )
      changed = true
    }

    if (changed) {
      app.save(col)
      console.log('[ITEMS_MEDIA] campos image/technical_drawing criados em items')
    }
  },
  (app) => {
    // down: remove os dois campos (os arquivos gravados permanecem no storage)
    try {
      const col = app.findCollectionByNameOrId('items')
      let changed = false
      for (const fname of ['image', 'technical_drawing']) {
        if (col.fields.getByName(fname)) {
          col.fields.removeByName(fname)
          changed = true
        }
      }
      if (changed) app.save(col)
    } catch (e) {
      console.warn('[ITEMS_MEDIA] down falhou: ' + e)
    }
  },
)
