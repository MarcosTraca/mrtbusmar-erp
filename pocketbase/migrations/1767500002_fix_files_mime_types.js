// [0.0.1119] Garante que o campo 'files' das coleções service_proposals e
// service_orders NÃO tenha restrição de mimeTypes (DWG/DXF chegam dos navegadores
// com tipos variados: application/acad, application/dwg, application/dxf,
// image/x-dwg, image/vnd.dwg, image/vnd.dxf, application/octet-stream...).
// A migration 1741800052 tentou zerar mimeTypes via setter no Goja, que não
// persiste a alteração — aqui usamos drop+recreate do campo e CONFERIMOS LENDO
// DE VOLTA a definição (não confiamos no "applied").
migrate(
  (app) => {
    const targetCols = ['service_proposals', 'service_orders']

    for (const colName of targetCols) {
      const col = app.findCollectionByNameOrId(colName)
      let field = col.fields.getByName('files')

      // Campo não existe: criar sem nenhuma restrição
      if (!field) {
        col.fields.add(
          new FileField({
            name: 'files',
            maxSelect: 20,
            maxSize: 52428800, // 50MB
          }),
        )
        app.save(col)
      } else {
        const restricted = Array.isArray(field.mimeTypes) && field.mimeTypes.length > 0
        const wrongMaxSelect = field.maxSelect !== 20
        const wrongMaxSize = field.maxSize !== 52428800

        if (restricted || wrongMaxSelect || wrongMaxSize) {
          // drop + recreate: o setter de propriedades no Goja não persiste de forma
          // confiável (caso 1741800052), então recriamos o campo do zero.
          // Recriar não apaga os arquivos já gravados no storage.
          for (let attempt = 0; attempt < 3; attempt++) {
            const fresh = app.findCollectionByNameOrId(colName)
            const f = fresh.fields.getByName('files')
            if (!f) break
            fresh.fields.removeByName('files')
            app.save(fresh)

            const fresh2 = app.findCollectionByNameOrId(colName)
            fresh2.fields.add(
              new FileField({
                name: 'files',
                maxSelect: 20,
                maxSize: 52428800, // 50MB
              }),
            )
            app.save(fresh2)

            // CONFERÊNCIA: ler de volta a definição do campo
            const check = app.findCollectionByNameOrId(colName).fields.getByName('files')
            const mimeTypes = check && Array.isArray(check.mimeTypes) ? check.mimeTypes : []
            console.log(
              '[0.0.1119] ' +
                colName +
                '.files mimeTypes após tentativa ' +
                (attempt + 1) +
                ': ' +
                JSON.stringify(mimeTypes) +
                ' maxSelect=' +
                (check ? check.maxSelect : '?') +
                ' maxSize=' +
                (check ? check.maxSize : '?'),
            )
            if (mimeTypes.length === 0 && check.maxSelect === 20 && check.maxSize === 52428800) {
              field = check
              break
            }
          }
        }
      }

      // Verificação final obrigatória — se ainda estiver restrito, a migration FALHA
      const finalCheck = app.findCollectionByNameOrId(colName).fields.getByName('files')
      if (!finalCheck) {
        throw new Error('[0.0.1119] campo files não existe em ' + colName)
      }
      const finalMimes = Array.isArray(finalCheck.mimeTypes) ? finalCheck.mimeTypes : []
      console.log(
        '[0.0.1119] VERIFICAÇÃO FINAL ' +
          colName +
          '.files: mimeTypes=' +
          JSON.stringify(finalMimes) +
          ' maxSelect=' +
          finalCheck.maxSelect +
          ' maxSize=' +
          finalCheck.maxSize,
      )
      if (finalMimes.length > 0) {
        throw new Error(
          '[0.0.1119] ' +
            colName +
            '.files ainda com mimeTypes restritos: ' +
            JSON.stringify(finalMimes),
        )
      }
      if (finalCheck.maxSelect !== 20 || finalCheck.maxSize !== 52428800) {
        throw new Error(
          '[0.0.1119] ' +
            colName +
            '.files com maxSelect/maxSize inesperados: ' +
            finalCheck.maxSelect +
            '/' +
            finalCheck.maxSize,
        )
      }
    }
  },
  (app) => {
    // down: restaura a lista original da 1741550008 em service_proposals
    const col = app.findCollectionByNameOrId('service_proposals')
    const field = col.fields.getByName('files')
    if (field) {
      col.fields.removeByName('files')
      app.save(col)
      const fresh = app.findCollectionByNameOrId('service_proposals')
      fresh.fields.add(
        new FileField({
          name: 'files',
          maxSelect: 20,
          maxSize: 52428800,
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
      app.save(fresh)
    }
  },
)
