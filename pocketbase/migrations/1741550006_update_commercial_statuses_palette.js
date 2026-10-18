migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('commercial_statuses')

    // Statuses padrão desejados com suas respectivas cores da paleta MRT Busmar
    const desiredStatuses = [
      { name: 'Em Elaboração', color: '#64748B', order: 1 },
      { name: 'Enviada aguardando aprovação', color: '#2563EB', order: 2 },
      { name: 'Aprovado', color: '#16A34A', order: 3 },
      { name: 'Não Aprovado', color: '#DC2626', order: 4 },
      { name: 'Recusada', color: '#DC2626', order: 5 },
      { name: 'Vencida', color: '#D97706', order: 6 },
      { name: 'Cancelada', color: '#52525B', order: 7 },
    ]

    for (const item of desiredStatuses) {
      const existing = app.findRecordsByFilter(
        'commercial_statuses',
        `name = "${item.name}"`,
        '',
        1,
        0,
      )

      if (existing.length > 0) {
        const rec = existing[0]
        rec.set('color', item.color)
        rec.set('order', item.order)
        rec.set('active', true)
        app.save(rec)
      } else {
        const rec = new Record(col)
        rec.set('name', item.name)
        rec.set('color', item.color)
        rec.set('order', item.order)
        rec.set('active', true)
        app.save(rec)
      }
    }

    // Atualiza também se existir 'Aprovada', 'Não Aprovada' ou 'Enviada' antigas para manter consistência de cores
    const legacyStatuses = [
      { name: 'Aprovada', color: '#16A34A' },
      { name: 'Não Aprovada', color: '#DC2626' },
      { name: 'Enviada', color: '#2563EB' },
    ]
    for (const leg of legacyStatuses) {
      const found = app.findRecordsByFilter('commercial_statuses', `name = "${leg.name}"`, '', 1, 0)
      if (found.length > 0) {
        const r = found[0]
        r.set('color', leg.color)
        app.save(r)
      }
    }
  },
  (app) => {
    // no-op revert
  },
)
