migrate(
  (app) => {
    // 1. Atualizar nome do usuário Marcos Traça se existir
    try {
      const adminUser = app.findAuthRecordByEmail('_pb_users_auth_', 'marcostraca@icloud.com')
      adminUser.set('name', 'Marcos Traça')
      app.save(adminUser)
    } catch (_) {}

    // 2. Adicionar campos can_view_files e can_delete_files em department_permissions e menu_permissions
    try {
      const deptPermsCol = app.findCollectionByNameOrId('department_permissions')
      if (!deptPermsCol.fields.getByName('can_view_files')) {
        deptPermsCol.fields.add(new BoolField({ name: 'can_view_files' }))
      }
      if (!deptPermsCol.fields.getByName('can_delete_files')) {
        deptPermsCol.fields.add(new BoolField({ name: 'can_delete_files' }))
      }
      app.save(deptPermsCol)
    } catch (e) {
      console.log('Error adding file permission fields to department_permissions:', e)
    }

    try {
      const menuPermsCol = app.findCollectionByNameOrId('menu_permissions')
      if (!menuPermsCol.fields.getByName('can_view_files')) {
        menuPermsCol.fields.add(new BoolField({ name: 'can_view_files' }))
      }
      if (!menuPermsCol.fields.getByName('can_delete_files')) {
        menuPermsCol.fields.add(new BoolField({ name: 'can_delete_files' }))
      }
      app.save(menuPermsCol)
    } catch (e) {
      console.log('Error adding file permission fields to menu_permissions:', e)
    }

    // Backfill padrão nos registros existentes de department_permissions:
    try {
      const deptPermRecords = app.findRecordsByFilter(
        'department_permissions',
        'id != ""',
        '',
        500,
        0,
      )
      for (const rec of deptPermRecords) {
        rec.set('can_view_files', true)
        rec.set('can_delete_files', true)
        app.save(rec)
      }
    } catch (e) {
      console.log('Backfill files permissions error:', e)
    }

    // 3. Coleção collaborator_groups (Grupos de Colaboradores)
    const sellersCol = app.findCollectionByNameOrId('sellers')
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    const deptsCol = app.findCollectionByNameOrId('departments')

    let groupsCol
    try {
      groupsCol = app.findCollectionByNameOrId('collaborator_groups')
    } catch (_) {
      groupsCol = new Collection({
        name: 'collaborator_groups',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'color', type: 'text' },
          {
            name: 'members',
            type: 'relation',
            collectionId: sellersCol.id,
            maxSelect: 50,
            cascadeDelete: false,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_collab_groups_name ON collaborator_groups (name)'],
      })
      app.save(groupsCol)
    }

    // 4. Coleção group_permissions (Permissões de Acesso por Grupo)
    let groupPermsCol
    try {
      groupPermsCol = app.findCollectionByNameOrId('group_permissions')
    } catch (_) {
      groupPermsCol = new Collection({
        name: 'group_permissions',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          {
            name: 'group',
            type: 'relation',
            required: true,
            collectionId: groupsCol.id,
            maxSelect: 1,
            cascadeDelete: true,
          },
          { name: 'module_key', type: 'text', required: true },
          { name: 'module_name', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'can_view', type: 'bool' },
          { name: 'can_add', type: 'bool' },
          { name: 'can_update', type: 'bool' },
          { name: 'can_delete', type: 'bool' },
          { name: 'can_configure', type: 'bool' },
          { name: 'visible_in_sidebar', type: 'bool' },
          { name: 'can_view_values', type: 'bool' },
          { name: 'can_print_with_value', type: 'bool' },
          { name: 'can_print_without_value', type: 'bool' },
          { name: 'can_settle_payable', type: 'bool' },
          { name: 'can_settle_receivable', type: 'bool' },
          { name: 'can_view_payment_terms', type: 'bool' },
          { name: 'can_view_files', type: 'bool' },
          { name: 'can_delete_files', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_group_perm_group_module ON group_permissions ("group", module_key)',
          'CREATE INDEX idx_group_perm_group ON group_permissions ("group")',
        ],
      })
      app.save(groupPermsCol)
    }

    // 5. Coleção webdesk_tickets (Chamados Internos)
    let ticketsCol
    try {
      ticketsCol = app.findCollectionByNameOrId('webdesk_tickets')
    } catch (_) {
      ticketsCol = new Collection({
        name: 'webdesk_tickets',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'ticket_number', type: 'text', required: true },
          { name: 'ticket_seq', type: 'number' },
          { name: 'title', type: 'text', required: true },
          { name: 'description', type: 'text' },
          {
            name: 'priority',
            type: 'select',
            required: true,
            values: ['Baixa', 'Média', 'Alta', 'Urgente'],
            maxSelect: 1,
          },
          {
            name: 'category',
            type: 'select',
            required: true,
            values: [
              'TI/Sistema',
              'Manutenção',
              'Administrativo',
              'Comercial',
              'Financeiro',
              'Produção',
              'Outros',
            ],
            maxSelect: 1,
          },
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['Aberto', 'Em atendimento', 'Aguardando solicitante', 'Resolvido', 'Fechado'],
            maxSelect: 1,
          },
          {
            name: 'target_type',
            type: 'select',
            values: ['collaborator', 'department', 'group'],
            maxSelect: 1,
          },
          {
            name: 'target_collaborator',
            type: 'relation',
            collectionId: sellersCol.id,
            maxSelect: 1,
          },
          {
            name: 'target_department',
            type: 'relation',
            collectionId: deptsCol.id,
            maxSelect: 1,
          },
          {
            name: 'target_group',
            type: 'relation',
            collectionId: groupsCol.id,
            maxSelect: 1,
          },
          {
            name: 'assigned_collaborator',
            type: 'relation',
            collectionId: sellersCol.id,
            maxSelect: 1,
          },
          {
            name: 'assigned_user',
            type: 'relation',
            collectionId: usersCol.id,
            maxSelect: 1,
          },
          { name: 'assigned_name', type: 'text' },
          {
            name: 'created_by_user',
            type: 'relation',
            collectionId: usersCol.id,
            maxSelect: 1,
          },
          { name: 'created_by_name', type: 'text' },
          { name: 'created_by_email', type: 'text' },
          {
            name: 'updated_by_user',
            type: 'relation',
            collectionId: usersCol.id,
            maxSelect: 1,
          },
          { name: 'updated_by_name', type: 'text' },
          { name: 'resolved_at', type: 'date' },
          { name: 'closed_at', type: 'date' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_ticket_num ON webdesk_tickets (ticket_number)',
          'CREATE INDEX idx_ticket_status ON webdesk_tickets (status)',
          'CREATE INDEX idx_ticket_priority ON webdesk_tickets (priority)',
          'CREATE INDEX idx_ticket_created_by ON webdesk_tickets (created_by_email)',
        ],
      })
      app.save(ticketsCol)
    }

    // 6. Coleção webdesk_replies (Interações / Respostas dos chamados)
    let repliesCol
    try {
      repliesCol = app.findCollectionByNameOrId('webdesk_replies')
    } catch (_) {
      repliesCol = new Collection({
        name: 'webdesk_replies',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          {
            name: 'ticket',
            type: 'relation',
            required: true,
            collectionId: ticketsCol.id,
            maxSelect: 1,
            cascadeDelete: true,
          },
          { name: 'message', type: 'text', required: true },
          {
            name: 'author_user',
            type: 'relation',
            collectionId: usersCol.id,
            maxSelect: 1,
          },
          { name: 'author_name', type: 'text', required: true },
          { name: 'author_email', type: 'text' },
          { name: 'is_internal_note', type: 'bool' },
          { name: 'status_changed_to', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_replies_ticket ON webdesk_replies (ticket, created ASC)'],
      })
      app.save(repliesCol)
    }

    // 7. Coleção system_changes (Alterações do Sistema / Demandas de Melhoria)
    let sysChangesCol
    try {
      sysChangesCol = app.findCollectionByNameOrId('system_changes')
    } catch (_) {
      sysChangesCol = new Collection({
        name: 'system_changes',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'title', type: 'text', required: true },
          { name: 'description', type: 'text', required: true },
          {
            name: 'priority',
            type: 'select',
            required: true,
            values: ['Baixa', 'Média', 'Alta', 'Urgente'],
            maxSelect: 1,
          },
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['Registrada', 'Em análise', 'Em desenvolvimento', 'Concluída'],
            maxSelect: 1,
          },
          { name: 'module_target', type: 'text' },
          { name: 'author_name', type: 'text' },
          {
            name: 'author_user',
            type: 'relation',
            collectionId: usersCol.id,
            maxSelect: 1,
          },
          { name: 'notes', type: 'text' },
          { name: 'completed_at', type: 'date' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_syschanges_status ON system_changes (status)',
          'CREATE INDEX idx_syschanges_created ON system_changes (created DESC)',
        ],
      })
      app.save(sysChangesCol)
    }

    // 8. Seed inicial demonstrativo idempotente para Webdesk e Grupos
    try {
      const existingGroups = app.findRecordsByFilter('collaborator_groups', 'id != ""', '', 10, 0)
      if (existingGroups.length === 0) {
        const g1 = new Record(groupsCol)
        g1.set('name', 'Comitê de Qualidade e Fábrica')
        g1.set(
          'description',
          'Responsáveis pelo controle técnico, corte laser e calibração de peças.',
        )
        g1.set('color', '#5B8C51')
        app.save(g1)

        const g2 = new Record(groupsCol)
        g2.set('name', 'Equipe de Faturamento & Crédito')
        g2.set(
          'description',
          'Equipe responsável pela liberação financeira, cheques e faturamento de clientes.',
        )
        g2.set('color', '#2952A3')
        app.save(g2)
      }
    } catch (e) {
      console.log('Seed collaborator_groups skipped:', e)
    }

    try {
      const existingTickets = app.findRecordsByFilter('webdesk_tickets', 'id != ""', '', 10, 0)
      if (existingTickets.length === 0) {
        const t1 = new Record(ticketsCol)
        t1.set('ticket_number', 'WD-0001')
        t1.set('ticket_seq', 1)
        t1.set('title', 'Ajuste de bico de corte laser máquina Bystronic')
        t1.set(
          'description',
          'Solicito revisão e troca do bico 1.5mm da máquina de corte laser para chapas de aço inox 304.',
        )
        t1.set('priority', 'Alta')
        t1.set('category', 'Manutenção')
        t1.set('status', 'Em atendimento')
        t1.set('created_by_name', 'Marcos Traça')
        t1.set('created_by_email', 'marcostraca@icloud.com')
        t1.set('assigned_name', 'Operador Fábrica')
        app.save(t1)

        const rep = new Record(repliesCol)
        rep.set('ticket', t1.id)
        rep.set(
          'message',
          'Chamado recebido pela manutenção. Bico sobressalente já separado no almoxarifado.',
        )
        rep.set('author_name', 'Marcos Traça')
        rep.set('author_email', 'marcostraca@icloud.com')
        rep.set('status_changed_to', 'Em atendimento')
        app.save(rep)
      }
    } catch (e) {
      console.log('Seed webdesk_tickets skipped:', e)
    }

    try {
      const existingChanges = app.findRecordsByFilter('system_changes', 'id != ""', '', 10, 0)
      if (existingChanges.length === 0) {
        const c1 = new Record(sysChangesCol)
        c1.set('title', 'Integração de leitura de código de barras nas etiquetas de produção')
        c1.set(
          'description',
          'Permitir leitura de QR Code / Código de barras para agilizar o apontamento da ordem de serviço diretamente no chão de fábrica.',
        )
        c1.set('priority', 'Média')
        c1.set('status', 'Em análise')
        c1.set('module_target', 'Ordens de Serviço')
        c1.set('author_name', 'Marcos Traça')
        app.save(c1)
      }
    } catch (e) {
      console.log('Seed system_changes skipped:', e)
    }
  },
  (app) => {
    try {
      const tCol = app.findCollectionByNameOrId('webdesk_replies')
      app.delete(tCol)
    } catch (_) {}
    try {
      const tCol = app.findCollectionByNameOrId('webdesk_tickets')
      app.delete(tCol)
    } catch (_) {}
    try {
      const gCol = app.findCollectionByNameOrId('group_permissions')
      app.delete(gCol)
    } catch (_) {}
    try {
      const gCol = app.findCollectionByNameOrId('collaborator_groups')
      app.delete(gCol)
    } catch (_) {}
    try {
      const sCol = app.findCollectionByNameOrId('system_changes')
      app.delete(sCol)
    } catch (_) {}
  },
)
