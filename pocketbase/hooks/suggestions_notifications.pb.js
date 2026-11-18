/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.670 / 0.0.819 — Notificações do sino para SUGESTÕES E IDEIAS (suggestions).
 *
 * onCreate (0.0.670):
 * - Notifica TODOS os usuários ativos, EXCETO o autor (author_user).
 * - [0.0.819] Cria também a MENSAGEM AUTOMÁTICA de confirmação para o AUTOR
 *   ("SUGESTÃO RECEBIDA — ESTAREMOS ANALISANDO").
 *
 * onUpdate (0.0.819):
 * - Quando o ADMIN/GERÊNCIA responde a sugestão (status/admin_notes/reviewed_at
 *   mudam), cria notificação de RESPOSTA para o AUTOR da sugestão.
 *
 * type='suggestion' (select de notifications ampliado na migração 1741900101).
 * Frontend: NotificationBell renderiza kind='suggestion_confirmation',
 * kind='suggestion_answered' e kind='suggestion' com cartões diferenciados.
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
    const sugestaoId = String(record.get('id') || '')

    if (!titulo) {
      e.next()
      return
    }

    const notifCol = $app.findCollectionByNameOrId('notifications')

    const saveNotif = function (targetUserId, notifTitle, notifMsg, metadata) {
      const notif = new Record(notifCol)
      notif.set('title', notifTitle)
      notif.set('message', notifMsg)
      notif.set('type', 'suggestion')
      notif.set('link', '/sugestoes-ideias')
      notif.set('read', false)
      notif.set('metadata', metadata)
      notif.set('target_user', targetUserId)
      $app.save(notif)
    }

    // ---------- [0.0.819] MENSAGEM AUTOMÁTICA de confirmação para o AUTOR ----------
    try {
      if (autorUsuarioId) {
        saveNotif(
          autorUsuarioId,
          'SUGESTÃO RECEBIDA',
          'RECEBEMOS SUA SUGESTÃO "' +
            titulo.slice(0, 120) +
            '" — ESTAREMOS ANALISANDO. AGRADECEMOS A CONTRIBUIÇÃO!',
          {
            kind: 'suggestion_confirmation',
            suggestion_id: sugestaoId,
            title: titulo,
            category: categoria,
          },
        )
      }
    } catch (errConfirm) {
      console.log('[SUGESTAO_NOTIFY] erro na confirmação ao autor:', errConfirm)
    }

    // ---------- Notificação para TODOS os demais usuários (0.0.670) ----------
    const msg =
      'NOVA SUGESTÃO REGISTRADA POR ' +
      (autorNome || 'USUÁRIO').toUpperCase() +
      (categoria ? ' — ' + categoria.toUpperCase() : '') +
      ': ' +
      titulo.slice(0, 160)

    const metadata = {
      kind: 'suggestion',
      suggestion_id: sugestaoId,
      title: titulo,
      category: categoria,
      author_name: autorNome,
      author_email: autorEmail,
    }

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

        saveNotif(userId, 'NOVA SUGESTÃO E IDEIA', msg, metadata)
      } catch (errUser) {
        console.log('[SUGESTAO_NOTIFY] erro ao notificar usuário:', errUser)
      }
    }
  } catch (err) {
    console.log('[SUGESTAO_NOTIFY] erro no onCreate:', err)
  }
  e.next()
}, 'suggestions')

// ---------------------------------------------------------------------------
// [0.0.819] RESPOSTA DO ADMIN: ao atualizar a sugestão (status/admin_notes/
// reviewed_at), notifica o AUTOR com a resposta — apenas quando há mudança
// relevante e somente UMA vez por revisão.
// ---------------------------------------------------------------------------
onRecordUpdate((e) => {
  try {
    const record = e.record
    const sugestaoId = String(record.get('id') || '')
    const titulo = String(record.get('title') || '')
      .trim()
      .toUpperCase()
    const autorUsuarioId = String(record.get('author_user') || '').trim()
    const autorEmail = String(record.get('author_email') || '')
      .trim()
      .toLowerCase()

    const original = record.original()
    const prevStatus = String(original.get('status') || '')
    const prevNotes = String(original.get('admin_notes') || '')
    const prevReviewedAt = String(original.get('reviewed_at') || '')

    const novoStatus = String(record.get('status') || '')
    const novasNotas = String(record.get('admin_notes') || '')
    const novoReviewedAt = String(record.get('reviewed_at') || '')

    const statusMudou = novoStatus && novoStatus !== prevStatus
    const notasMudaram = novasNotas && novasNotas !== prevNotes
    const revisadoAgora = novoReviewedAt && novoReviewedAt !== prevReviewedAt

    // Nada relevante mudou (ex.: só toque em outro campo) — segue o fluxo normal
    if (!autorUsuarioId || (!statusMudou && !notasMudaram && !revisadoAgora)) {
      e.next()
      return
    }

    // Evita duplicar: já existe notificação de resposta para ESTA revisão?
    const jaExistente = $app.findRecordsByFilter(
      'notifications',
      "type = 'suggestion' && target_user = '" +
        autorUsuarioId +
        "' && created > '" +
        (novoReviewedAt || new Date().toISOString().slice(0, 19).replace('T', ' ')) +
        "'",
      '-created',
      1,
      0,
    )
    let alreadyAnswered = false
    for (const n of jaExistente) {
      try {
        const meta = JSON.parse(String(n.get('metadata') || '{}') || '{}')
        if (
          String(meta.kind || '') === 'suggestion_answered' &&
          String(meta.suggestion_id || '') === sugestaoId
        ) {
          alreadyAnswered = true
          break
        }
      } catch (errMeta) {
        /* ignora metadata inválida */
      }
    }
    if (alreadyAnswered) {
      e.next()
      return
    }

    // Nome de quem respondeu (token de auth da requisição, quando disponível)
    let respondedorNome = ''
    try {
      const auth = $app.findAuthRecordByToken(
        e.requestInfo().auth,
        $app.findCollectionByNameOrId('users').authToken.duration,
      )
      if (auth) respondedorNome = String(auth.get('name') || '').trim()
    } catch (errAuth) {
      /* sem token — segue vazio */
    }

    const autorNome = String(record.get('author_name') || 'USUÁRIO').trim()
    const msg =
      (respondedorNome ? respondedorNome.toUpperCase() : 'A ADMINISTRAÇÃO') +
      ' RESPONDEU SUA SUGESTÃO "' +
      titulo.slice(0, 120) +
      '"' +
      (novoStatus ? ' — STATUS: ' + novoStatus.toUpperCase() : '')

    const notifCol = $app.findCollectionByNameOrId('notifications')
    const notif = new Record(notifCol)
    notif.set('title', 'RESPONDERAM SUA SUGESTÃO')
    notif.set('message', msg)
    notif.set('type', 'suggestion')
    notif.set('link', '/sugestoes-ideias')
    notif.set('read', false)
    notif.set('metadata', {
      kind: 'suggestion_answered',
      suggestion_id: sugestaoId,
      title: titulo,
      status: novoStatus,
      notes: novasNotas,
      answered_by: respondedorNome,
    })
    notif.set('target_user', autorUsuarioId)
    $app.save(notif)

    console.log(
      '[SUGESTAO_NOTIFY] resposta enviada ao autor ' +
        (autorNome || autorEmail) +
        ' (sugestão ' +
        sugestaoId +
        ')',
    )
  } catch (err) {
    console.log('[SUGESTAO_NOTIFY] erro no onUpdate:', err)
  }
  e.next()
}, 'suggestions')
