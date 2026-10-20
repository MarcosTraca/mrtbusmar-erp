/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // 1. Mapeamento de normalização para os 7 nomes canônicos:
    // Em Digitação, Enviada, Lida, Aprovada, Não Aprovada, Vencida, Cancelada
    const canonicalMap = {
      'Em Elaboração': 'Em Digitação',
      'Em Digitação': 'Em Digitação',
      'Enviada aguardando aprovação': 'Enviada',
      Enviada: 'Enviada',
      Lida: 'Lida',
      Aprovado: 'Aprovada',
      Aprovada: 'Aprovada',
      'Não Aprovado': 'Não Aprovada',
      'Não Aprovada': 'Não Aprovada',
      Recusada: 'Não Aprovada',
      Vencido: 'Vencida',
      Vencida: 'Vencida',
      Cancelado: 'Cancelada',
      Cancelada: 'Cancelada',
    }

    // 2. Backfill em service_proposals (commercial_status e client_response)
    try {
      const proposalsCol = app.findCollectionByNameOrId('service_proposals')
      if (proposalsCol) {
        // Normaliza commercial_status
        const props = app.findRecordsByFilter('service_proposals', "id != ''", '', 500, 0)
        for (let i = 0; i < props.length; i++) {
          const p = props[i]
          let modified = false
          const commStatus = p.getString('commercial_status') || ''
          const mappedComm = canonicalMap[commStatus]
          if (mappedComm && mappedComm !== commStatus) {
            p.set('commercial_status', mappedComm)
            modified = true
          }

          // Normaliza client_response para valores canônicos se aplicável
          const clientResp = p.getString('client_response') || ''
          if (clientResp === 'Recusada' || clientResp === 'Recusado') {
            p.set('client_response', 'Não Aprovado')
            modified = true
          }

          if (modified) {
            app.save(p)
          }
        }
      }
    } catch (e) {
      console.log('Erro ao normalizar service_proposals:', e)
    }

    // 3. Backfill em service_orders (commercial_status)
    try {
      const ordersCol = app.findCollectionByNameOrId('service_orders')
      if (ordersCol) {
        const orders = app.findRecordsByFilter('service_orders', "id != ''", '', 500, 0)
        for (let i = 0; i < orders.length; i++) {
          const o = orders[i]
          const commStatus = o.getString('commercial_status') || ''
          const mappedComm = canonicalMap[commStatus]
          if (mappedComm && mappedComm !== commStatus) {
            o.set('commercial_status', mappedComm)
            app.save(o)
          }
        }
      }
    } catch (e) {
      console.log('Erro ao normalizar service_orders:', e)
    }

    // 4. Limpeza da coleção commercial_statuses:
    // Garantir que os 7 canônicos existam e remover duplicados/obsoletos ("Aprovado", "Não Aprovado", "Recusada", "Em Elaboração")
    try {
      const col = app.findCollectionByNameOrId('commercial_statuses')
      if (col) {
        // Definição canônica com cores e ordens padrão
        const canonicalList = [
          {
            name: 'Em Digitação',
            color: '#64748B',
            order: 1,
            description: 'Proposta sendo confeccionada pela equipe comercial',
          },
          {
            name: 'Enviada',
            color: '#2563EB',
            order: 2,
            description: 'Proposta enviada ao cliente por WhatsApp ou e-mail',
          },
          {
            name: 'Lida',
            color: '#0D9488',
            order: 3,
            description: 'Cliente abriu e visualizou a proposta pelo link',
          },
          {
            name: 'Aprovada',
            color: '#16A34A',
            order: 4,
            description: 'Proposta aceita e aprovada pelo cliente',
          },
          {
            name: 'Não Aprovada',
            color: '#DC2626',
            order: 5,
            description: 'Proposta recusada ou não aprovada pelo cliente',
          },
          {
            name: 'Vencida',
            color: '#D97706',
            order: 6,
            description: 'Proposta com prazo de validade expirado',
          },
          {
            name: 'Cancelada',
            color: '#52525B',
            order: 7,
            description: 'Proposta cancelada pela equipe comercial',
          },
        ]

        // Assegura existência e ordem dos 7 canônicos
        for (let i = 0; i < canonicalList.length; i++) {
          const c = canonicalList[i]
          const found = app.findRecordsByFilter(
            'commercial_statuses',
            `name = "${c.name}"`,
            '',
            1,
            0,
          )
          if (found && found.length > 0) {
            const rec = found[0]
            rec.set('order', c.order)
            rec.set('color', c.color)
            if (!rec.getString('description') && c.description) {
              rec.set('description', c.description)
            }
            app.save(rec)
          } else {
            const rec = new Record(col)
            rec.set('name', c.name)
            rec.set('color', c.color)
            rec.set('order', c.order)
            rec.set('description', c.description)
            app.save(rec)
          }
        }

        // Exclui registros não canônicos ("Aprovado", "Não Aprovado", "Recusada", etc)
        const deprecatedNames = [
          'Aprovado',
          'Não Aprovado',
          'Recusada',
          'Em Elaboração',
          'Enviada aguardando aprovação',
        ]
        for (let i = 0; i < deprecatedNames.length; i++) {
          const depName = deprecatedNames[i]
          const toDelete = app.findRecordsByFilter(
            'commercial_statuses',
            `name = "${depName}"`,
            '',
            10,
            0,
          )
          for (let j = 0; j < toDelete.length; j++) {
            app.delete(toDelete[j])
          }
        }
      }
    } catch (e) {
      console.log('Erro ao atualizar collection commercial_statuses:', e)
    }
  },
  (app) => {
    // Reversão no-op idempotente
  },
)
