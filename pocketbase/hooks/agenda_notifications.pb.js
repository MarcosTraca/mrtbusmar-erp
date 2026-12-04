/// <reference path="../pb_data/types.d.ts" />

/**
 * Hook de Agenda Corporativa MRT Busmar
 * (regra do criador 0.0.1154) — Envia notificação por E-MAIL para o CRIADOR do
 * evento/agendamento (campo created_by → users.email), pulando o ator (quem
 * executou a ação não recebe a própria notificação). NENHUM broadcast para
 * departamento/cargo nem para lista de colaboradores (target_users).
 * Padrão institucional: azul da marca #2070A0, textos em caixa alta e e-mails em minúsculas.
 */

onRecordAfterCreateSuccess((e) => {
  try {
    const record = e.record
    const title = record.getString('title') || 'COMPROMISSO AGENDADO'
    const description = record.getString('description') || ''
    const eventDate = record.getString('event_date') || ''
    const startTime = record.getString('start_time') || ''
    const endTime = record.getString('end_time') || ''
    const type = record.getString('type') || 'reunião'
    const videoLink = record.getString('video_link') || ''
    const createdByName = record.getString('created_by_name') || 'EQUIPE MRT BUSMAR'

    // Formata a data DD/MM/YYYY se estiver em YYYY-MM-DD
    let formattedDate = eventDate
    if (eventDate && eventDate.indexOf('-') !== -1) {
      const parts = eventDate.split('-')
      if (parts.length === 3) {
        formattedDate = `${parts[2]}/${parts[1]}/${parts[0]}`
      }
    }

    // REGRA DO CRIADOR: destinatário ÚNICO = created_by (fallback created_by_name
    // → sellers → user_account/email). O ator não recebe (anti-auto-notificação).
    let actorId = ''
    try {
      const auth = e.requestInfo().auth
      if (auth && auth.get) actorId = String(auth.get('id') || '')
    } catch (errAuth) {
      /* sem token — segue vazio */
    }

    let recipientEmails = []

    let creatorUserId = String(record.getString('created_by') || '').trim()
    if (!creatorUserId && createdByName && createdByName !== 'EQUIPE MRT BUSMAR') {
      try {
        const sellers = $app.findRecordsByFilter('sellers', "name = '{:nm}'", '', 1, 0, {
          nm: createdByName.toLowerCase(),
        })
        if (sellers.length > 0) {
          creatorUserId = String(sellers[0].get('user_account') || '').trim()
          if (!creatorUserId) {
            const sellerEmail = String(sellers[0].get('email') || '')
              .trim()
              .toLowerCase()
            if (sellerEmail) {
              try {
                const users = $app.findRecordsByFilter('users', "email = '{:em}'", '', 1, 0, {
                  em: sellerEmail,
                })
                if (users.length > 0) creatorUserId = String(users[0].get('id') || '')
              } catch (_) {}
            }
          }
        }
      } catch (errSeller) {
        console.log('[AGENDA_HOOK] erro ao resolver criador via sellers:', errSeller)
      }
    }

    if (creatorUserId && creatorUserId !== actorId) {
      try {
        const uRec = $app.findRecordById('users', creatorUserId)
        if (uRec) {
          const em = (uRec.getString('email') || '').trim().toLowerCase()
          if (em) recipientEmails.push(em)
        }
      } catch (_) {}
    }

    if (recipientEmails.length > 0) {
      // Monta template de e-mail institucional no padrão MRT Busmar
      const videoLinkHtml = videoLink
        ? `
          <div style="margin: 24px 0; padding: 16px; background-color: #f0f7fb; border: 1px solid #b8daed; border-radius: 8px; text-align: center;">
            <p style="margin: 0 0 10px 0; font-size: 13px; font-weight: bold; color: #2070A0;">LINK DA REUNIÃO ONLINE DISPONÍVEL</p>
            <a href="${videoLink}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 12px 24px; background-color: #2070A0; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 14px; border-radius: 6px;">
              ENTRAR NA REUNIÃO (ZOOM / TEAMS / MEET)
            </a>
            <p style="margin: 10px 0 0 0; font-size: 11px; color: #64748b; word-break: break-all;">
              Link direto: <a href="${videoLink}" style="color: #2070A0;">${videoLink}</a>
            </p>
          </div>
        `
        : ''

      const emailSubject = `AGENDA MRT BUSMAR: ${title.toUpperCase()} — ${formattedDate}`

      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
          <div style="background-color: #2070A0; padding: 20px; text-align: center; color: #ffffff;">
            <h2 style="margin: 0; font-size: 18px; letter-spacing: 0.5px; text-transform: uppercase;">AGENDA CORPORATIVA MRT BUSMAR</h2>
            <p style="margin: 5px 0 0 0; font-size: 12px; opacity: 0.9;">NOVO COMPROMISSO MARCADO</p>
          </div>
          <div style="padding: 24px; color: #1e293b; line-height: 1.5;">
            <h3 style="margin-top: 0; color: #2070A0; font-size: 16px; text-transform: uppercase;">${title.toUpperCase()}</h3>

            <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px;">
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-weight: bold; width: 140px; text-transform: uppercase;">DATA:</td>
                <td style="padding: 8px 0; font-weight: bold; color: #0f172a;">${formattedDate}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-weight: bold; text-transform: uppercase;">HORÁRIO:</td>
                <td style="padding: 8px 0; font-weight: bold; color: #0f172a;">${startTime} ÀS ${endTime}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-weight: bold; text-transform: uppercase;">TIPO:</td>
                <td style="padding: 8px 0; text-transform: uppercase; color: #0f172a;">${type.toUpperCase()}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-weight: bold; text-transform: uppercase;">MARCADO POR:</td>
                <td style="padding: 8px 0; text-transform: uppercase; color: #0f172a;">${createdByName.toUpperCase()}</td>
              </tr>
              ${
                description
                  ? `<tr>
                      <td style="padding: 8px 0; color: #64748b; font-weight: bold; vertical-align: top; text-transform: uppercase;">DETALHES:</td>
                      <td style="padding: 8px 0; color: #334155;">${description.toUpperCase().replace(/\n/g, '<br/>')}</td>
                    </tr>`
                  : ''
              }
            </table>

            ${videoLinkHtml}

            <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; text-align: center;">
              <p style="margin: 0;">ESTA É UMA NOTIFICAÇÃO AUTOMÁTICA DO SISTEMA MRT BUSMAR ERP.</p>
              <p style="margin: 4px 0 0 0;">ACESSE O MÓDULO AGENDA NO SISTEMA PARA MAIS DETALHES OU TESTAR SEUS DISPOSITIVOS.</p>
            </div>
          </div>
        </div>
      `

      for (let i = 0; i < recipientEmails.length; i++) {
        const toEmail = recipientEmails[i]
        try {
          const mailClient = $app.newMailClient()
          mailClient.send(
            new MailerMessage({
              from: {
                address: $app.settings().meta.senderAddress || 'no-reply@mrtbusmar.com.br',
                name: $app.settings().meta.senderName || 'MRT BUSMAR ERP',
              },
              to: [{ address: toEmail }],
              subject: emailSubject,
              html: emailHtml,
            }),
          )
          console.log('[AGENDA_HOOK] E-mail de notificação enviado com sucesso para:', toEmail)
        } catch (sendErr) {
          console.log('[AGENDA_HOOK] Falha ao enviar e-mail para ' + toEmail + ':', sendErr)
        }
      }
    }
  } catch (err) {
    console.log('[AGENDA_HOOK] Erro geral no processamento de e-mails da agenda:', err)
  } finally {
    e.next()
  }
}, 'agenda_events')
