/// <reference path="../pb_data/types.d.ts" />

/**
 * Hook de Agenda Corporativa MRT Busmar
 * Envia notificação por e-mail para os destinatários da marcação (colaboradores ou departamento)
 * Mantendo o padrão institucional: azul da marca #2070A0, textos em caixa alta e e-mails em minúsculas.
 */

onRecordAfterCreateSuccess((e) => {
  try {
    const record = e.record
    const targetMode = record.getString('target_mode')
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

    const recipientEmails = []

    if (targetMode === 'colaborador') {
      const targetUserIds = record.getStringSlice('target_users') || []
      for (let i = 0; i < targetUserIds.length; i++) {
        const uId = targetUserIds[i]
        try {
          const uRec = $app.findRecordById('users', uId)
          if (uRec) {
            const em = (uRec.getString('email') || '').trim().toLowerCase()
            if (em && recipientEmails.indexOf(em) === -1) {
              recipientEmails.push(em)
            }
          }
        } catch (_) {}
      }
    } else if (targetMode === 'departamento') {
      const targetRole = (record.getString('target_role') || '').trim().toUpperCase()
      if (targetRole) {
        try {
          // Busca vendedores/colaboradores com o cargo especificado
          const sellers = $app.findRecordsByFilter(
            'sellers',
            `active = true && role = '${targetRole}'`,
            '',
            100,
            0,
          )
          for (let i = 0; i < sellers.length; i++) {
            const sRec = sellers[i]
            const em = (sRec.getString('email') || '').trim().toLowerCase()
            if (em && recipientEmails.indexOf(em) === -1) {
              recipientEmails.push(em)
            }
          }
        } catch (errDept) {
          console.log('[AGENDA_HOOK] Erro ao buscar colaboradores do departamento:', errDept)
        }
      }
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
            <p style="margin: 5px 0 0 0; font-size: 12px; opacity: 0.9;">NOVO COMPROMISSO MARCADO PARA VOCÊ</p>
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
