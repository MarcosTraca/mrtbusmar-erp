/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.670 / 0.0.819 / 0.0.1333 — Notificações do sino para SUGESTÕES E IDEIAS.
 *
 * onCreate:
 * - [0.0.819] MENSAGEM AUTOMÁTICA de confirmação para o AUTOR
 *   ("SUGESTÃO RECEBIDA — ESTAREMOS ANALISANDO") — mantida.
 * - [0.0.1333] RESTAURAÇÃO do comportamento anterior (como antes da 0.0.1154):
 *   a notificação "NOVA SUGESTÃO E IDEIA" volta a ser criada PARA CADA USUÁRIO
 *   (uma cópia por usuário, mesmo padrão dos registros de 2026-12-03), para que
 *   a gerência/administração volte a VER as sugestões enviadas pelos colegas no
 *   sino e no badge do menu. A 0.0.1154 restringira a cópia ao próprio autor —
 *   que já recebia a confirmação — e a sugestão nova parou de aparecer para
 *   quem acompanhava o fluxo.
 *
 * onUpdate (0.0.819):
 * - Quando o ADMIN/GERÊNCIA responde a sugestão (status/admin_notes/reviewed_at
 *   mudam), cria notificação de RESPOSTA para o AUTOR da sugestão — mantida.
 *
 * [0.0.1333] TODOS os findRecordsByFilter passam a INTERPOLAR o valor direto no
 * filtro (escapando aspas simples): bind params ({:em} + objeto) NÃO resolvem no
 * Goja de hooks — a cascata author_email → users / author_name → sellers nunca
 * encontrava nada por causa disso.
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
    let autorUsuarioId = String(record.get('author_user') || '').trim()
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

    // Resolve o autor quando não há author_user: author_email → users (consulta
    // FILTRADA, com valor INTERPOLADO — bind params não resolvem no Goja);
    // sem e-mail, author_name → sellers → user_account/email.
    if (!autorUsuarioId) {
      const escEmail = autorEmail.replace(/'/g, "\\'")
      if (autorEmail) {
        try {
          const users = $app.findRecordsByFilter('users', "email = '" + escEmail + "'", '', 1, 0)
          if (users.length > 0) autorUsuarioId = String(users[0].get('id') || '')
        } catch (errUser) {
          console.log('[SUGESTAO_NOTIFY] erro ao resolver autor por e-mail:', errUser)
        }
      } else if (autorNome) {
        const escNome = autorNome.toLowerCase().replace(/'/g, "\\'")
        try {
          const sellers = $app.findRecordsByFilter('sellers', "name = '" + escNome + "'", '', 1, 0)
          if (sellers.length > 0) {
            autorUsuarioId = String(sellers[0].get('user_account') || '').trim()
            if (!autorUsuarioId) {
              const sellerEmail = String(sellers[0].get('email') || '')
                .trim()
                .toLowerCase()
              if (sellerEmail) {
                try {
                  const users = $app.findRecordsByFilter(
                    'users',
                    "email = '" + sellerEmail.replace(/'/g, "\\'") + "'",
                    '',
                    1,
                    0,
                  )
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

    // ---------- [0.0.1333] NOVA SUGESTÃO: restaurado o BROADCAST por usuário ----------
    // Uma notificação por usuário (mesmo padrão observado nos registros anteriores
    // à 0.0.1154), para que a sugestão volte a aparecer para todos — inclusive a
    // gerência/administração — no sino e no badge do menu lateral.
    try {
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

      const todosUsuarios = $app.findRecordsByFilter('users', "id != ''", '-created', 500, 0)
      for (const u of todosUsuarios) {
        const uid = String(u.get('id') || '')
        if (!uid) continue
        try {
          saveNotif(uid, 'NOVA SUGESTÃO E IDEIA', msg, metadata)
        } catch (errOne) {
          console.log('[SUGESTAO_NOTIFY] erro ao notificar usuário ' + uid + ':', errOne)
        }
      }
    } catch (errBroadcast) {
      console.log('[SUGESTAO_NOTIFY] erro no broadcast da nova sugestão:', errBroadcast)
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

    // Resolve o autor quando não há author_user (mesma cascata do onCreate,
    // com valores INTERPOLADOS — bind params não resolvem no Goja)
    let targetUserId = autorUsuarioId
    if (!targetUserId) {
      if (autorEmail) {
        try {
          const users = $app.findRecordsByFilter(
            'users',
            "email = '" + autorEmail.replace(/'/g, "\\'") + "'",
            '',
            1,
            0,
          )
          if (users.length > 0) targetUserId = String(users[0].get('id') || '')
        } catch (errUser) {
          console.log('[SUGESTAO_NOTIFY] erro ao resolver autor por e-mail:', errUser)
        }
      } else {
        const autorNome = String(record.get('author_name') || '').trim()
        if (autorNome) {
          try {
            const sellers = $app.findRecordsByFilter(
              'sellers',
              "name = '" + autorNome.toLowerCase().replace(/'/g, "\\'") + "'",
              '',
              1,
              0,
            )
            if (sellers.length > 0) {
              targetUserId = String(sellers[0].get('user_account') || '').trim()
              if (!targetUserId) {
                const sellerEmail = String(sellers[0].get('email') || '')
                  .trim()
                  .toLowerCase()
                if (sellerEmail) {
                  try {
                    const users = $app.findRecordsByFilter(
                      'users',
                      "email = '" + sellerEmail.replace(/'/g, "\\'") + "'",
                      '',
                      1,
                      0,
                    )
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
