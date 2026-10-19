/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // 1. Atualizar e criar status comerciais na coleção commercial_statuses
    try {
      const statusesCollection = app.findCollectionByNameOrId('commercial_statuses')
      if (statusesCollection) {
        // Renomear "Em Elaboração" -> "Em Digitação"
        try {
          const records = app.findRecordsByFilter(
            'commercial_statuses',
            'name = "Em Elaboração"',
            '',
            1,
          )
          if (records && records.length > 0) {
            records[0].set('name', 'Em Digitação')
            records[0].set('color', '#64748B')
            app.save(records[0])
          }
        } catch (e) {
          console.log('Aviso ao renomear Em Elaboração:', e)
        }

        // Renomear "Enviada aguardando aprovação" -> "Enviada"
        try {
          const records = app.findRecordsByFilter(
            'commercial_statuses',
            'name = "Enviada aguardando aprovação"',
            '',
            1,
          )
          if (records && records.length > 0) {
            records[0].set('name', 'Enviada')
            records[0].set('color', '#2563EB')
            app.save(records[0])
          }
        } catch (e) {
          console.log('Aviso ao renomear Enviada aguardando aprovação:', e)
        }

        // Renomear "Aprovado" -> "Aprovada"
        try {
          const records = app.findRecordsByFilter('commercial_statuses', 'name = "Aprovado"', '', 1)
          if (records && records.length > 0) {
            records[0].set('name', 'Aprovada')
            records[0].set('color', '#16A34A')
            app.save(records[0])
          }
        } catch (e) {
          console.log('Aviso ao renomear Aprovado:', e)
        }

        // Renomear "Não Aprovado" -> "Não Aprovada"
        try {
          const records = app.findRecordsByFilter(
            'commercial_statuses',
            'name = "Não Aprovado"',
            '',
            1,
          )
          if (records && records.length > 0) {
            records[0].set('name', 'Não Aprovada')
            records[0].set('color', '#DC2626')
            app.save(records[0])
          }
        } catch (e) {
          console.log('Aviso ao renomear Não Aprovado:', e)
        }

        // Adicionar nova etapa "Lida" se não existir
        try {
          const existingLida = app.findRecordsByFilter(
            'commercial_statuses',
            'name = "Lida"',
            '',
            1,
          )
          if (!existingLida || existingLida.length === 0) {
            const lidaRecord = new Record(statusesCollection)
            lidaRecord.set('name', 'Lida')
            lidaRecord.set('color', '#0D9488')
            lidaRecord.set('order', 3)
            lidaRecord.set('description', 'Cliente abriu e visualizou a proposta pelo link')
            lidaRecord.set('is_system', true)
            app.save(lidaRecord)
          }
        } catch (e) {
          console.log('Aviso ao criar status Lida:', e)
        }
      }
    } catch (err) {
      console.log('Erro ao ajustar commercial_statuses:', err)
    }

    // 2. Adicionar campos em service_proposals para rastreio de cancelamento com gestão e análise de crédito
    try {
      const proposalsCollection = app.findCollectionByNameOrId('service_proposals')
      if (proposalsCollection) {
        const newFields = [
          { name: 'read_at', type: 'date' },
          { name: 'cancelled_by_name', type: 'text' },
          { name: 'cancelled_authorized_by', type: 'text' },
          { name: 'credit_requested_by', type: 'text' },
          { name: 'credit_requested_by_name', type: 'text' },
          { name: 'credit_requested_at', type: 'date' },
          { name: 'credit_reviewed_by_name', type: 'text' },
          { name: 'credit_reviewed_at', type: 'date' },
        ]

        let modified = false
        for (const f of newFields) {
          const existing = proposalsCollection.fields.getByName(f.name)
          if (!existing) {
            if (f.type === 'date') {
              proposalsCollection.fields.add(new DateField({ name: f.name }))
            } else {
              proposalsCollection.fields.add(new TextField({ name: f.name }))
            }
            modified = true
          }
        }

        if (modified) {
          app.save(proposalsCollection)
        }
      }
    } catch (err) {
      console.log('Erro ao adicionar campos em service_proposals:', err)
    }
  },
  (app) => {
    // Revert opcional
  },
)
