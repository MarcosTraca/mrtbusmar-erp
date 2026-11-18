/// <reference path="../pb_data/types.d.ts" />

/**
 * PONTO AUTOMÁTICO NO LOGIN (0.0.605+).
 * Reaproveita as MESMAS regras do cartão de ponto do quiosque (kiosk-registrar-ponto,
 * ponto_producao.pb.js), mas identifica o colaborador pelo E-MAIL DO USUÁRIO LOGADO
 * (sem PIN). Chamado silenciosamente pelo front logo após o login bem-sucedido:
 * se o colaborador não tiver ficha/horário ou os 4 registros do dia já estiverem
 * preenchidos, apenas NÃO registra (sem erro para o usuário).
 * Rota: POST /backend/v1/mrt/login-registrar-ponto  (requer token de auth)
 * Body: { email? } — o e-mail autenticado tem prioridade sobre o body.
 */
routerAdd('POST', '/backend/v1/mrt/login-registrar-ponto', (e) => {
  const toSafeStr = (v) => {
    if (v === undefined || v === null) return ''
    const s = String(v)
    if (s.indexOf('function') !== -1 && s.indexOf('[native code]') !== -1) return ''
    return s
  }

  const extractBody = () => {
    let b = {}
    try {
      if (e.requestInfo && typeof e.requestInfo === 'function') {
        const info = e.requestInfo()
        if (info && info.body) b = info.body
      }
    } catch (_) {}
    if (!b || Object.keys(b).length === 0) {
      try {
        const raw = toString(e.request.body)
        if (raw) b = JSON.parse(raw)
      } catch (_) {}
    }
    return b || {}
  }

  const timeToMinutes = (t) => {
    const s = toSafeStr(t).trim()
    if (!s || s.indexOf(':') === -1) return null
    const parts = s.split(':')
    const h = Number(parts[0])
    const m = Number(parts[1])
    if (isNaN(h) || isNaN(m)) return null
    return h * 60 + m
  }

  const minutesToTime = (mins) => {
    const normalized = ((mins % 1440) + 1440) % 1440
    const h = Math.floor(normalized / 60)
    const m = normalized % 60
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  }

  // Recupera o registro de autenticação (e.auth ou token do header Authorization)
  let authRecord = e.auth
  if (!authRecord) {
    try {
      const authHeader = toSafeStr(e.request.header.get('Authorization'))
      const parts = authHeader.split(' ')
      const token = parts.length === 2 ? parts[1] : parts[0]
      if (token) {
        authRecord = $app.findAuthRecordByToken(token, 'auth')
      }
    } catch (_) {}
  }

  if (!authRecord) {
    return e.json(401, {
      success: false,
      registered: false,
      message: 'NÃO AUTORIZADO: USUÁRIO NÃO AUTENTICADO.',
    })
  }

  // E-mail do usuário logado tem prioridade; body.email é apenas fallback
  let email = ''
  try {
    email = toSafeStr(authRecord.getString('email')).trim().toLowerCase()
  } catch (_) {}
  if (!email || email.indexOf('@') === -1) {
    const body = extractBody()
    email = toSafeStr(body.email).trim().toLowerCase()
  }
  email = email.replace(/'/g, '')

  if (!email || email.indexOf('@') === -1) {
    return e.json(400, {
      success: false,
      registered: false,
      message: 'E-MAIL DO COLABORADOR NÃO IDENTIFICADO.',
    })
  }

  // Localiza a ficha do colaborador pelo e-mail (sem PIN); se a ficha não tiver
  // e-mail (ou tiver e-mail diferente do login), cai no vínculo user_account,
  // que é a referência canônica entre o login e a ficha (padrão do ERP).
  let seller = null
  try {
    seller = $app.findFirstRecordByFilter('sellers', `email = '${email}'`)
  } catch (_) {
    seller = null
  }
  if (!seller) {
    try {
      seller = $app.findFirstRecordByFilter('sellers', `user_account = '${authRecord.id}'`)
    } catch (_) {
      seller = null
    }
  }
  if (!seller) {
    try {
      // Último recurso: e-mail da ficha igual ao do login SEM @domínio (parte local)
      const localPart = email.split('@')[0]
      seller = $app.findFirstRecordByFilter('sellers', `email ~ '${localPart}'`)
    } catch (_) {
      seller = null
    }
  }

  // Sem ficha vinculada: resposta silenciosa (o front não mostra erro)
  if (!seller) {
    return e.json(200, {
      success: true,
      registered: false,
      reason: 'SEM_FICHA',
      message: 'COLABORADOR SEM FICHA VINCULADA AO E-MAIL DO LOGIN. PONTO NÃO REGISTRADO.',
    })
  }

  if (seller.getBool('is_blocked') === true) {
    return e.json(200, {
      success: true,
      registered: false,
      reason: 'BLOQUEADO',
      message: 'COLABORADOR COM ACESSO SUSPENSO. PONTO NÃO REGISTRADO.',
    })
  }

  // Resolve UNIDADE DO COLABORADOR (campo seller.unidade tem prioridade, fallback pelo departamento)
  let collabUnidade = toSafeStr(seller.getString('unidade')).toUpperCase()
  if (!collabUnidade || (collabUnidade !== 'MATRIZ' && collabUnidade !== 'FILIAL')) {
    let deptName = ''
    try {
      const dId = toSafeStr(seller.getString('department'))
      if (dId) {
        const d = $app.findRecordById('departments', dId)
        if (d) deptName = toSafeStr(d.getString('name')).toUpperCase()
      }
    } catch (_) {}
    collabUnidade = deptName.indexOf('FILIAL') !== -1 ? 'FILIAL' : 'MATRIZ'
  }

  // Data e hora OFICIAIS DO SERVIDOR em horário de Brasília (UTC-3)
  const now = new Date()
  const brOffsetMs = -3 * 60 * 60 * 1000
  const brDate = new Date(now.getTime() + brOffsetMs + now.getTimezoneOffset() * 60 * 1000)
  const dateStr = brDate.toISOString().substring(0, 10)
  const currentHours = brDate.getHours()
  const currentMinutes = brDate.getMinutes()
  const currentTimeStr = `${String(currentHours).padStart(2, '0')}:${String(currentMinutes).padStart(2, '0')}`
  const nowMinutes = currentHours * 60 + currentMinutes
  const currentDayOfWeek = brDate.getDay() // 0..6

  // Horários configurados (aba 4) com sobrescrita por schedule_by_day
  let confStartStr = toSafeStr(seller.getString('allowed_start')).trim()
  let confEndStr = toSafeStr(seller.getString('allowed_end')).trim()
  let confLunchStartStr = toSafeStr(seller.getString('lunch_start')).trim()
  let confLunchEndStr = toSafeStr(seller.getString('lunch_end')).trim()

  const schedJson = toSafeStr(seller.getString('schedule_by_day')).trim()
  let isOffDay = false
  if (schedJson) {
    try {
      const sched = JSON.parse(schedJson)
      const dayCfg = sched[String(currentDayOfWeek)]
      if (dayCfg) {
        if (dayCfg.active === false) {
          isOffDay = true
        }
        if (dayCfg.start) confStartStr = toSafeStr(dayCfg.start).trim()
        if (dayCfg.end) confEndStr = toSafeStr(dayCfg.end).trim()
        if (dayCfg.lunch_start) confLunchStartStr = toSafeStr(dayCfg.lunch_start).trim()
        if (dayCfg.lunch_end) confLunchEndStr = toSafeStr(dayCfg.lunch_end).trim()
      }
    } catch (_) {}
  }

  // Fallbacks razoáveis se não configurado
  if (!confStartStr) confStartStr = '07:00'
  if (!confEndStr) confEndStr = '17:00'
  if (!confLunchStartStr) confLunchStartStr = '12:00'
  if (!confLunchEndStr) confLunchEndStr = '13:00'

  const confStartMin = timeToMinutes(confStartStr) || 7 * 60
  const confEndMin = timeToMinutes(confEndStr) || 17 * 60
  const confLunchStartMin = timeToMinutes(confLunchStartStr) || 12 * 60

  // Folga no dia: não registra (silencioso)
  if (isOffDay) {
    return e.json(200, {
      success: true,
      registered: false,
      reason: 'FOLGA',
      message: 'HOJE É DIA DE FOLGA CONFIGURADO. PONTO NÃO REGISTRADO.',
    })
  }

  // Registro de time_tracking de hoje deste colaborador
  let trackingRecord = null
  try {
    trackingRecord = $app.findFirstRecordByFilter(
      'time_tracking',
      `seller = '${seller.id}' && date ~ '${dateStr}'`,
    )
  } catch (_) {
    trackingRecord = null
  }

  const e1 = trackingRecord ? toSafeStr(trackingRecord.getString('entry_1')).trim() : ''
  const s1 = trackingRecord ? toSafeStr(trackingRecord.getString('exit_1')).trim() : ''
  const e2 = trackingRecord ? toSafeStr(trackingRecord.getString('entry_2')).trim() : ''
  const s2 = trackingRecord ? toSafeStr(trackingRecord.getString('exit_2')).trim() : ''

  // MESMA sequência canônica do quiosque
  let targetEvent = ''
  if (!e1) {
    targetEvent = 'ENTRADA'
  } else if (!s1) {
    targetEvent = 'SAIDA_ALMOCO'
  } else if (!e2) {
    targetEvent = 'VOLTA_ALMOCO'
  } else if (!s2) {
    targetEvent = 'SAIDA'
  } else {
    // Os 4 registros já preenchidos: não registra (silencioso)
    return e.json(200, {
      success: true,
      registered: false,
      reason: 'COMPLETO',
      message: 'TODOS OS 4 REGISTROS DE PONTO DE HOJE JÁ FORAM PREENCHIDOS.',
    })
  }

  // ANTI-DUPLICIDADE (0.0.822): uma batida por evento, com janela de debounce de
  // 10 minutos desde a última marcação (last_event_time). Evita que relogins /
  // restaurações de sessão em sequência poluam os slots do dia (ex.: um login às
  // 18:50 virar "VOLTA DO ALMOÇO" quando o expediente já tinha terminado).
  const lastEventTime = trackingRecord
    ? toSafeStr(trackingRecord.getString('last_event_time')).trim()
    : ''
  const lastEventMinutes = timeToMinutes(lastEventTime)
  if (trackingRecord && lastEventMinutes !== null) {
    const diffMinutes = nowMinutes - lastEventMinutes
    if (diffMinutes >= 0 && diffMinutes < 10) {
      return e.json(200, {
        success: true,
        registered: false,
        reason: 'DEBOUNCE',
        message: `PONTO JÁ REGISTRADO ÀS ${lastEventTime}. AGUARDE 10 MINUTOS PARA NOVA MARCAÇÃO.`,
      })
    }
  }

  // 1. ENTRADA: tolerância de até 4 minutos antes do início
  if (targetEvent === 'ENTRADA') {
    const minEntryAllowed = confStartMin - 4
    if (nowMinutes < minEntryAllowed) {
      return e.json(200, {
        success: true,
        registered: false,
        reason: 'ANTECIPADO',
        message: `REGISTRO DE ENTRADA ANTECIPADO RECUSADO. PERMITIDO A PARTIR DAS ${minutesToTime(minEntryAllowed)}.`,
      })
    }
  }

  // 2. SAÍDA PARA ALMOÇO: só após lunch_start - 15 min
  if (targetEvent === 'SAIDA_ALMOCO') {
    if (nowMinutes < confLunchStartMin - 15) {
      return e.json(200, {
        success: true,
        registered: false,
        reason: 'ALMOCO_AINDA_NAO',
        message: `HORÁRIO DE ALMOÇO AINDA NÃO INICIADO. HORÁRIO CONFIGURADO: ${confLunchStartStr}.`,
      })
    }
  }

  // 3. VOLTA DO ALMOÇO: só após 60 minutos de intervalo
  if (targetEvent === 'VOLTA_ALMOCO') {
    const s1Min = timeToMinutes(s1)
    if (s1Min !== null) {
      const minReturnMinutes = s1Min + 60
      if (nowMinutes < minReturnMinutes) {
        return e.json(200, {
          success: true,
          registered: false,
          reason: 'INTERVALO_INCOMPLETO',
          remainingMinutes: minReturnMinutes - nowMinutes,
          exactReturnTime: minutesToTime(minReturnMinutes),
          message: `INTERVALO OBRIGATÓRIO DE 60 MINUTOS AINDA NÃO COMPLETADO. RETORNO LIBERADO: ${minutesToTime(minReturnMinutes)}.`,
        })
      }
    }
  }

  // 4. SAÍDA: sem bloqueio (mesma regra do quiosque)

  // Grava o ponto no time_tracking
  if (!trackingRecord) {
    const col = $app.findCollectionByNameOrId('time_tracking')
    trackingRecord = new Record(col)
    trackingRecord.set('seller', seller.id)
    trackingRecord.set('date', `${dateStr} 00:00:00.000Z`)
    trackingRecord.set('unidade', collabUnidade)
    trackingRecord.set('source', 'PONTO_PRODUCAO')
  }

  if (targetEvent === 'ENTRADA') {
    trackingRecord.set('entry_1', currentTimeStr)
  } else if (targetEvent === 'SAIDA_ALMOCO') {
    trackingRecord.set('exit_1', currentTimeStr)
  } else if (targetEvent === 'VOLTA_ALMOCO') {
    trackingRecord.set('entry_2', currentTimeStr)
  } else if (targetEvent === 'SAIDA') {
    trackingRecord.set('exit_2', currentTimeStr)
  }

  trackingRecord.set('unidade', collabUnidade)
  trackingRecord.set('source', 'PONTO_PRODUCAO')
  trackingRecord.set('last_event', targetEvent)
  trackingRecord.set('last_event_time', currentTimeStr)

  // Recalcula total_worked_minutes (mesma regra do quiosque)
  const currentE1 = trackingRecord.getString('entry_1')
  const currentS1 = trackingRecord.getString('exit_1')
  const currentE2 = trackingRecord.getString('entry_2')
  const currentS2 = trackingRecord.getString('exit_2')

  let totalMinutes = 0
  const mE1 = timeToMinutes(currentE1)
  const mS1 = timeToMinutes(currentS1)
  if (mE1 !== null && mS1 !== null && mS1 > mE1) {
    totalMinutes += mS1 - mE1
  }
  const mE2 = timeToMinutes(currentE2)
  const mS2 = timeToMinutes(currentS2)
  if (mE2 !== null && mS2 !== null && mS2 > mE2) {
    totalMinutes += mS2 - mE2
  }
  trackingRecord.set('total_worked_minutes', totalMinutes)

  try {
    $app.save(trackingRecord)
  } catch (saveErr) {
    const raw = toSafeStr(saveErr && saveErr.message ? saveErr.message : saveErr).toUpperCase()
    return e.json(500, {
      success: false,
      registered: false,
      message: `FALHA AO REGISTRAR PONTO NO BANCO DE DADOS: ${raw}`,
    })
  }

  const eventLabels = {
    ENTRADA: 'ENTRADA',
    SAIDA_ALMOCO: 'SAÍDA PARA ALMOÇO',
    VOLTA_ALMOCO: 'VOLTA DO ALMOÇO',
    SAIDA: 'SAÍDA DO EXPEDIENTE',
  }

  return e.json(200, {
    success: true,
    registered: true,
    event: targetEvent,
    eventLabel: eventLabels[targetEvent] || targetEvent,
    time: currentTimeStr,
    collabName: toSafeStr(seller.getString('name')).toUpperCase(),
    unidade: collabUnidade,
    message: `${eventLabels[targetEvent] || targetEvent} REGISTRADA AUTOMATICAMENTE NO LOGIN ÀS ${currentTimeStr}.`,
    today: {
      id: trackingRecord.id,
      entry_1: toSafeStr(trackingRecord.getString('entry_1')),
      exit_1: toSafeStr(trackingRecord.getString('exit_1')),
      entry_2: toSafeStr(trackingRecord.getString('entry_2')),
      exit_2: toSafeStr(trackingRecord.getString('exit_2')),
      total_worked_minutes: totalMinutes,
      unidade: collabUnidade,
      last_event: targetEvent,
      last_event_time: currentTimeStr,
    },
  })
})
