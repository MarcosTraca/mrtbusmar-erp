migrate(
  (app) => {
    // 1. Unificar registros duplicados em production_types de forma idempotente
    // Regra MRT Busmar: tudo em caixa alta no sistema.
    // Compara por nome normalizado (trim e uppercase).
    // Mantém o registro mais antigo (ou com dados mais completos de execution/description/terceirizado)
    // e apaga os extras duplicados.
    // Atualiza o nome dos registros mantidos para CAIXA ALTA.
    try {
      const records = app.findRecordsByFilter('production_types', '', 'created', 0, 0)
      if (!records || records.length === 0) return

      // Agrupa por nome canônico em caixa alta
      const groups = {}
      for (const rec of records) {
        const rawName = String(rec.get('name') || '')
          .trim()
          .toUpperCase()
        if (!rawName) continue
        if (!groups[rawName]) {
          groups[rawName] = []
        }
        groups[rawName].push(rec)
      }

      for (const canonName of Object.keys(groups)) {
        const list = groups[canonName]
        if (list.length === 0) continue

        // Escolhe o melhor registro para manter:
        // Prioriza o que já tem 'execution' preenchido, ou description, ou mais antigo
        let bestRec = list[0]
        for (let i = 1; i < list.length; i++) {
          const cur = list[i]
          const bestHasExec = Boolean(bestRec.get('execution'))
          const curHasExec = Boolean(cur.get('execution'))
          const bestHasDesc = Boolean(bestRec.get('description'))
          const curHasDesc = Boolean(cur.get('description'))

          if (!bestHasExec && curHasExec) {
            bestRec = cur
          } else if (!bestHasDesc && curHasDesc && bestHasExec === curHasExec) {
            bestRec = cur
          }
        }

        // Consolida campos dos duplicados no bestRec se bestRec estiver vazio
        let updatedBest = false
        if (bestRec.get('name') !== canonName) {
          bestRec.set('name', canonName)
          updatedBest = true
        }

        for (const cur of list) {
          if (cur.id === bestRec.id) continue

          if (!bestRec.get('execution') && cur.get('execution')) {
            bestRec.set('execution', cur.get('execution'))
            updatedBest = true
          }
          if (!bestRec.get('description') && cur.get('description')) {
            bestRec.set('description', cur.get('description'))
            updatedBest = true
          }
          if (!bestRec.get('terceirizado_nome') && cur.get('terceirizado_nome')) {
            bestRec.set('terceirizado_nome', cur.get('terceirizado_nome'))
            updatedBest = true
          }
          if (!bestRec.get('tag_coringa') && cur.get('tag_coringa')) {
            bestRec.set('tag_coringa', cur.get('tag_coringa'))
            updatedBest = true
          }
        }

        if (updatedBest) {
          app.save(bestRec)
        }

        // Deleta os registros excedentes
        for (const cur of list) {
          if (cur.id === bestRec.id) continue
          try {
            app.delete(cur)
          } catch (delErr) {
            console.warn('Erro ao remover tipo de produção duplicado:', cur.id, delErr)
          }
        }
      }

      // Garante que TODOS os registros restantes tenham nome em CAIXA ALTA
      const remaining = app.findRecordsByFilter('production_types', '', 'order,name', 0, 0)
      for (const rec of remaining) {
        const raw = String(rec.get('name') || '').trim()
        const upper = raw.toUpperCase()
        if (raw !== upper) {
          rec.set('name', upper)
          app.save(rec)
        }
      }
    } catch (err) {
      console.warn('Aviso na migração de unificação de production_types:', err)
    }
  },
  () => {
    // Migração de dados de unificação / deduplicação não precisa de rollback destrutivo
  },
)
