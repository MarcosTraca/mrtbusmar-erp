/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.670 — Notificação no sino para TODOS os demais usuários quando uma nova
 * SUGESTÃO é registrada em SUGESTÕES E IDEIAS (suggestions).
 *
 * - Dispara em onCreate na coleção suggestions.
 * - Cria uma notificação para CADA usuário ativo, EXCETO o autor
 *   (author_user) — quem registrou a sugestão não recebe.
 * - type='suggestion' (select de notifications já ampliado na migração
 *   1741900101, que também criou a coleção suggestions).
 * - link='/sugestoes-ideias' e metadata com title/category/author.
 * - Frontend: NotificationBell já renderiza o ícone de lâmpada para o type.
 *
 * Toda a lógica vive DENTRO do callback: a VM do PocketBase executa callbacks
 * em um pool separado — declarações de nível superior não são acessíveis lá.
 */

onRecordCreate((e) => {
  try {
    const record = e.record
    const titulo = String(record.get('title') || '')
      .trim()
      .toUpperCase()
    const categoria = String(record.get('category') || '').trim()
    const autorNome = String(record.get('author_name') || '').trim()
    const autorEmail = String(record.get('author_email') || '')
      .trim()
      .toLowerCase()
    const autorUsuarioId = String(record.get('author_user') || '').trim()

    if (!titulo) {
      e.next()
      return
    }

    const msg =
      'NOVA SUGESTÃO REGISTRADA POR ' +
      (autorNome || 'USUÁRIO').toUpperCase() +
      (categoria ? ' — ' + categoria.toUpperCase() : '') +
      ': ' +
      titulo.slice(0, 160)

    const metadata = {
      kind: 'suggestion',
      suggestion_id: String(record.get('id') || ''),
      title: titulo,
      category: categoria,
      author_name: autorNome,
      author_email: autorEmail,
    }

    const notifCol = $app.findCollectionByNameOrId('notifications')
    const usuarios = $app.findAllRecords('users')
    for (const u of usuarios) {
      try {
        const userId = String(u.get('id') || '')
        if (!userId) continue
        // O autor da sugestão não recebe a própria notificação
        if (autorUsuarioId && userId === autorUsuarioId) continue
        // Fallback: quando a sugestão não tem author_user, casa por e-mail
        const uEmail = String(u.get('email') || '')
          .trim()
          .toLowerCase()
        if (!autorUsuarioId && autorEmail && uEmail === autorEmail) continue
        if (String(u.get('is_blocked') || '') === 'true') continue

        const notif = new Record(notifCol)
        notif.set('title', 'NOVA SUGESTÃO E IDEIA')
        notif.set('message', msg)
        notif.set('type', 'suggestion')
        notif.set('link', '/sugestoes-ideias')
        notif.set('read', false)
        notif.set('metadata', metadata)
        notif.set('target_user', userId)
        $app.save(notif)
      } catch (errUser) {
        console.log('[SUGESTAO_NOTIFY] erro ao notificar usuário:', errUser)
      }
    }
  } catch (err) {
    console.log('[SUGESTAO_NOTIFY] erro no onCreate:', err)
  }
  e.next()
}, 'suggestions')
