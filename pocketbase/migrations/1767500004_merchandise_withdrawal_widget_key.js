// [0.0.1143] REGISTRO DE RETIRADA DE MERCADORIA (OS) — a permissão individual
// criada na 0.0.1142 com widget_key 'financeiro_registro_retirada' passa a
// controlar a RETIRADA DE MERCADORIA na Ordem de Serviço (card 10 HISTÓRICO
// DE RETIRADAS), não a baixa do Financeiro. As linhas já gravadas em
// dashboard_permissions (target_type='user') são MIGRADAS para o novo
// widget_key 'os_registro_retirada_mercadoria', preservando os toggles
// marcados; o widget_name é atualizado para o novo rótulo.
migrate(
  (app) => {
    const legacyKey = 'financeiro_registro_retirada'
    const newKey = 'os_registro_retirada_mercadoria'
    const newName = 'REGISTRO DE RETIRADA DE MERCADORIA (OS)'

    const col = app.findCollectionByNameOrId('dashboard_permissions')

    let migrated = 0
    let skippedExisting = 0

    const records = app.findRecordsByFilter(
      col,
      "target_type = 'user' && widget_key = '" + legacyKey + "'",
      '-created',
      0,
      0,
    )

    for (const rec of records) {
      // Idempotente: se já existe linha com o novo key para o MESMO colaborador
      // e usuário, a linha legada é apenas removida (não duplica o toggle).
      const userId = rec.getString('user_id') || ''
      const collaboratorId = rec.getString('collaborator_id') || ''
      const dupFilter =
        "target_type = 'user' && widget_key = '" +
        newKey +
        "' && user_id = '" +
        userId +
        "' && collaborator_id = '" +
        collaboratorId +
        "'"
      const dups = app.findRecordsByFilter(col, dupFilter, '-created', 0, 0)
      if (dups.length > 0) {
        app.delete(rec)
        skippedExisting++
        continue
      }
      rec.set('widget_key', newKey)
      rec.set('widget_name', newName)
      app.save(rec)
      migrated++
    }

    console.log(
      '[0.0.1143] dashboard_permissions migradas: ' +
        migrated +
        ' linha(s) para ' +
        newKey +
        ', ' +
        skippedExisting +
        ' duplicada(s) removida(s)',
    )
  },
  (app) => {
    // down: devolve as linhas para o widget_key legado
    const col = app.findCollectionByNameOrId('dashboard_permissions')
    const legacyKey = 'financeiro_registro_retirada'
    const legacyName = 'REGISTRO DE RETIRADA (FINANCEIRO)'

    const records = app.findRecordsByFilter(
      col,
      "target_type = 'user' && widget_key = 'os_registro_retirada_mercadoria'",
      '-created',
      0,
      0,
    )
    for (const rec of records) {
      rec.set('widget_key', legacyKey)
      rec.set('widget_name', legacyName)
      app.save(rec)
    }
  },
)
