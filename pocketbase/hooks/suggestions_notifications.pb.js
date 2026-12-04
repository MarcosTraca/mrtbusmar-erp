/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.670 / 0.0.819 (regra do criador 0.0.1154) — Notificações do sino para
 * SUGESTÕES E IDEIAS (suggestions).
 *
 * onCreate:
 * - [0.0.819] MENSAGEM AUTOMÁTICA de confirmação para o AUTOR
 *   ("SUGESTÃO RECEBIDA — ESTAREMOS ANALISANDO") — mantida.
 * - [0.0.1154] REGRA DO CRIADOR: a notificação de "NOVA SUGESTÃO" vai SOMENTE
 *   para o criador/autor da sugestão (author_user; fallback author_email →
 *   users, em consulta FILTRADA). Quem executou a ação não recebe
 *   (anti-auto-notificação). NENHUM broadcast para todos os usuários.
 *
 * onUpdate (0.0.819):
 * - Quando o ADMIN/GERÊNCIA responde a sugestão (status/admin_notes/reviewed_at
 *   mudam), cria notificação de RESPOSTA para o AUTOR da sugestão — já no
 *   padrão destinatário único.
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

    // Ator (quem executou a ação) — não recebe a própria notificação
    let actorId = ''
    try {
      const auth = e.requestInfo().auth
      if (auth && auth.get) actorId = String(auth.get('id') || '')
    } catch (errAuth) {
      /* sem token — segue vazio */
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

    // ---------- [0.0.1154] REGRA DO CRIADOR: destinatário único = autor ----------
    // Resolve o autor quando não há author_user: author_email → users (consulta
    // FILTRADA); sem e-mail, author_name → sellers → user_account/email.
    if (!autorUsuarioId) {
      if (autorEmail) {
        try {
          const users = $app.findRecordsByFilter('users', "email = '{:em}'", '', 1, 0, {
            em: autorEmail,
          })
          if (users.length > 0) autorUsuarioId = String(users[0].get('id') || '')
        } catch (errUser) {
          console.log('[SUGESTAO_NOTIFY] erro ao resolver autor por e-mail:', errUser)
        }
      } else if (autorNome) {
        try {
          const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
            nm: autorNome.toLowerCase(),
          })
          if (sellers.length > 0) {
            autorUsuarioId = String(sellers[0].get('user_account') || '').trim()
            if (!autorUsuarioId) {
              const sellerEmail = String(sellers[0].get('email') || '')
                .trim()
                .toLowerCase()
              if (sellerEmail) {
                try {
                  const users = $app.findRecordsByFilter('users', "email = '{:em}'", '', 1, 0, {
                    em: sellerEmail,
                  })
                  if (users.length > 0) autorUsuarioId = String(users[0].get('id') || '')
                } catch (_) {}
              }
            }
          }
        } catch (errSeller) {
          console.log('[SUGESTAO_NOTIFY] erro ao resolver autor via sellers:', errSeller)
        }
      }
    }

    if (autorUsuarioId && autorUsuarioId !== actorId) {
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

      saveNotif(autorUsuarioId, 'NOVA SUGESTÃO E IDEIA', msg, metadata)
    }
  } catch (err) {
    console.log('[SUGESTAO_NOTIFY] erro no onCreate:', err)
  }
  e.next()
}, 'suggestions')

// ---------------------------------------------------------------------------
// [0.0.819] RESPOSTA DO ADMIN: ao atualizar a sugestão (status/admin_notes/
// reviewed_at), notifica o AUTOR com a resposta — apenas quando há mudança
// relevante e somente UMA vez por revisão (padrão destinatário único mantido).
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
    if (!statusMudou && !notasMudaram && !revisadoAgora) {
      e.next()
      return
    }

    // Resolve o autor quando não há author_user (mesma cascata do onCreate)
    let targetUserId = autorUsuarioId
    if (!targetUserId) {
      if (autorEmail) {
        try {
          const users = $app.findRecordsByFilter('users', "email = '{:em}'", '', 1, 0, {
            em: autorEmail,
          })
          if (users.length > 0) targetUserId = String(users[0].get('id') || '')
        } catch (errUser) {
          console.log('[SUGESTAO_NOTIFY] erro ao resolver autor por e-mail:', errUser)
        }
      } else {
        const autorNome = String(record.get('author_name') || '').trim()
        if (autorNome) {
          try {
            const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
              nm: autorNome.toLowerCase(),
            })
            if (sellers.length > 0) {
              targetUserId = String(sellers[0].get('user_account') || '').trim()
              if (!targetUserId) {
                const sellerEmail = String(sellers[0].get('email') || '')
                  .trim()
                  .toLowerCase()
                if (sellerEmail) {
                  try {
                    const users = $app.findRecordsByFilter('users', "email = '{:em}'", '', 1, 0, {
                      em: sellerEmail,
                    })
                    if (users.length > 0) targetUserId = String(users[0].get('id') || '')
                  } catch (_) {}
                }
              }
            }
          } catch (errSeller) {
            console.log('[SUGESTAO_NOTIFY] erro ao resolver autor via sellers:', errSeller)
          }
        }
      }
    }

    if (!targetUserId) {
      e.next()
      return
    }

    // Ator (quem respondeu) não recebe a própria notificação
    let actorId = ''
    try {
      const auth = e.requestInfo().auth
      if (auth && auth.get) actorId = String(auth.get('id') || '')
    } catch (errAuth) {
      /* sem token — segue vazio */
    }
    if (targetUserId === actorId) {
      e.next()
      return
    }

    // Evita duplicar: já existe notificação de resposta para ESTA revisão?
    const jaExistente = $app.findRecordsByFilter(
      'notifications',
      "type = 'suggestion' && target_user = '" +
        targetUserId +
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

    // Nome de quem respondeu (registro de auth da requisição, quando disponível)
    let respondedorNome = ''
    try {
      const auth = e.requestInfo().auth
      if (auth && auth.get) {
        respondedorNome = String(auth.get('name') || '').trim()
      }
    } catch (errAuth) {
      /* sem token — segue vazio */
    }

    const autorNome2 = String(record.get('author_name') || 'USUÁRIO').trim()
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
    notif.set('target_user', targetUserId)
    $app.save(notif)

    console.log(
      '[SUGESTAO_NOTIFY] resposta enviada ao autor ' +
        (autorNome2 || autorEmail) +
        ' (sugestão ' +
        sugestaoId +
        ')',
    )
  } catch (err) {
    console.log('[SUGESTAO_NOTIFY] erro no onUpdate:', err)
  }
  e.next()
}, 'suggestions')
