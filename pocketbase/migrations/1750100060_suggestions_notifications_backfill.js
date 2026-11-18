/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.821 — BACKFILL das notificações de Sugestões & Ideias para sugestões
 * que existiam ANTES do hook suggestions_notifications.pb.js estar deployado.
 *
 * Para cada sugestão:
 * 1. Confirmação ao AUTOR ("SUGESTÃO RECEBIDA — ESTAREMOS ANALISANDO"),
 *    quando o autor tem usuário e ainda não recebeu (kind=suggestion_confirmation).
 * 2. Resposta ao AUTOR ("RESPONDERAM SUA SUGESTÃO"), quando a sugestão já foi
 *    revisada (reviewed_at preenchido) e o autor ainda não foi notificado
 *    (kind=suggestion_answered para esta sugestão).
 *
 * Idempotente: roda de novo e não duplica (checa notificação existente antes de criar).
 */
migrate(
  (app) => {
    const notifCol = app.findCollectionByNameOrId('notifications')
    const sugestoes = app.findAllRecords('suggestions')

    for (const sug of sugestoes) {
      try {
        const sugId = String(sug.get('id') || '')
        const titulo = String(sug.get('title') || '')
          .trim()
          .toUpperCase()
        const categoria = String(sug.get('category') || '').trim()
        const autorNome = String(sug.get('author_name') || '').trim()
        const autorUsuarioId = String(sug.get('author_user') || '').trim()
        const autorEmail = String(sug.get('author_email') || '')
          .trim()
          .toLowerCase()
        const status = String(sug.get('status') || '').trim()
        const notes = String(sug.get('admin_notes') || '').trim()
        const reviewedAt = String(sug.get('reviewed_at') || '').trim()
        const reviewedByName = String(sug.get('reviewed_by_name') || '').trim()

        // Resolve o usuário do autor (author_user direto ou fallback por e-mail)
        let autorUser = null
        if (autorUsuarioId) {
          try {
            autorUser = app.findRecordById('users', autorUsuarioId)
          } catch (err) {
            autorUser = null
          }
        }
        if (!autorUser && autorEmail) {
          try {
            autorUser = app.findFirstRecordByFilter(
              'users',
              "email = '" + autorEmail.replace(/'/g, "\\'") + "'",
            )
          } catch (err) {
            autorUser = null
          }
        }

        // Notificações de sugestão já existentes PARA O AUTOR desta sugestão
        let notifsDoAutor = []
        if (autorUser) {
          notifsDoAutor = app.findRecordsByFilter(
            'notifications',
            "type = 'suggestion' && target_user = '" + autorUser.get('id') + "'",
            '-created',
            200,
            0,
          )
        }
        const temConfirmacao = notifsDoAutor.some((n) => {
          try {
            const meta = JSON.parse(String(n.get('metadata') || '{}') || '{}')
            return (
              String(meta.kind || '') === 'suggestion_confirmation' &&
              String(meta.suggestion_id || '') === sugId
            )
          } catch (err) {
            return false
          }
        })
        const temResposta = notifsDoAutor.some((n) => {
          try {
            const meta = JSON.parse(String(n.get('metadata') || '{}') || '{}')
            return (
              String(meta.kind || '') === 'suggestion_answered' &&
              String(meta.suggestion_id || '') === sugId
            )
          } catch (err) {
            return false
          }
        })

        const saveNotif = function (targetUserId, notifTitle, notifMsg, metadata) {
          const notif = new Record(notifCol)
          notif.set('title', notifTitle)
          notif.set('message', notifMsg)
          notif.set('type', 'suggestion')
          notif.set('link', '/sugestoes-ideias')
          notif.set('read', false)
          notif.set('metadata', metadata)
          notif.set('target_user', targetUserId)
          app.save(notif)
        }

        // 1. Confirmação ao autor (sempre que ainda não existe)
        if (autorUser && !temConfirmacao) {
          saveNotif(
            autorUser.get('id'),
            'SUGESTÃO RECEBIDA',
            'RECEBEMOS SUA SUGESTÃO "' +
              titulo.slice(0, 120) +
              '" — ESTAREMOS ANALISANDO. AGRADECEMOS A CONTRIBUIÇÃO!',
            {
              kind: 'suggestion_confirmation',
              suggestion_id: sugId,
              title: titulo,
              category: categoria,
            },
          )
        }

        // 2. Resposta ao autor (sugestões já revisadas antes do hook existir)
        if (autorUser && reviewedAt && !temResposta) {
          const respondedorNome = reviewedByName
          const msg =
            (respondedorNome ? respondedorNome.toUpperCase() : 'A ADMINISTRAÇÃO') +
            ' RESPONDEU SUA SUGESTÃO "' +
            titulo.slice(0, 120) +
            '"' +
            (status ? ' — STATUS: ' + status.toUpperCase() : '')

          saveNotif(autorUser.get('id'), 'RESPONDERAM SUA SUGESTÃO', msg, {
            kind: 'suggestion_answered',
            suggestion_id: sugId,
            title: titulo,
            status: status,
            notes: notes,
            answered_by: respondedorNome,
          })
        }
      } catch (errSug) {
        console.log('[SUGESTAO_BACKFILL] erro na sugestão:', errSug)
      }
    }
  },
  (app) => {
    // rollback: nada a desfazer (backfill de notificações)
  },
)
