/// <reference path="../pb_data/types.d.ts" />

/**
 * SAÍDA AUTOMÁTICA DO PONTO NO LOGOUT (0.0.824).
 * Complemento do login_ponto.pb.js: quando o usuário se desconecta (logout manual,
 * derrubada por horário de expediente, bloqueio pelo admin ou expiração/bloqueio por
 * inatividade), o front dispara este endpoint ANTES do redirect com fetch keepalive
 * (ou sendBeacon como fallback, com o token no corpo — beacon não envia headers).
 *
 * REGRA CENTRAL (diferente do login): o tipo de saída é INFERIDO DO HORÁRIO, nunca
 * pela sequência canônica de slots — um logout às 18h nunca vira "VOLTA DO ALMOÇO".
 * - Dentro (ou até 15 min antes) da janela de almoço E exit_1 vazio → SAIDA_ALMOCO.
 * - Qualquer outro horário → SAIDA (exit_2), sem bloqueio (mesma regra do quiosque).
 *
 * Anti-duplicidade:
 * - Se a saída inferida já estiver preenchida → não grava (JA_REGISTRADO), mesmo
 *   depois de decorrido o debounce — uma saída por janela por dia.
 * - Debounce de 10 minutos desde a última marcação (last_event_time), igual ao login.
 * - Se o colaborador não tem registro do dia, NADA é criado (logout não abre folha).
 *
 * Rota: POST /backend/v1/mrt/logout-registrar-ponto  (requer token de auth)
 * Body: { token? } — token também é aceito no corpo para sendBeacon.
 */
routerAdd('POST', '/backend/v1/mrt/logout-registrar-ponto', (e) => {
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

  // Recupera o registro de autenticação: header Authorization (fetch keepalive)
  // ou body.token (sendBeacon não consegue enviar headers).
  let authRecord = e.auth
  if (!authRecord) {
    let token = ''
    try {
      const authHeader = toSafeStr(e.request.header.get('Authorization'))
      const parts = authHeader.split(' ')
      token = parts.length === 2 ? parts[1] : parts[0]
    } catch (_) {}
    if (!token) {
      try {
        const body = extractBody()
        token = toSafeStr(body.token).trim()
      } catch (_) {}
    }
    if (token) {
      try {
        authRecord = $app.findAuthRecordByToken(token, 'auth')
      } catch (_) {
        authRecord = null
      }
    }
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

  // Mesma resolução de ficha do login_ponto.pb.js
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
      message: 'COLABORADOR SEM FICHA VINCULADA AO E-MAIL DO LOGIN. SAÍDA NÃO REGISTRADA.',
    })
  }

  if (seller.getBool('is_blocked') === true) {
    return e.json(200, {
      success: true,
      registered: false,
      reason: 'BLOQUEADO',
      message: 'COLABORADOR COM ACESSO SUSPENSO. SAÍDA NÃO REGISTRADA.',
    })
  }

  // Unidade do colaborador (mesma regra do login)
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
  const currentDayOfWeek = brDate.getDay()

  // Janelas configuradas (aba 4) com sobrescrita por schedule_by_day — iguais ao login
  let confLunchStartStr = toSafeStr(seller.getString('lunch_start')).trim()
  let confLunchEndStr = toSafeStr(seller.getString('lunch_end')).trim()

  const schedJson = toSafeStr(seller.getString('schedule_by_day')).trim()
  if (schedJson) {
    try {
      const sched = JSON.parse(schedJson)
      const dayCfg = sched[String(currentDayOfWeek)]
      if (dayCfg) {
        if (dayCfg.lunch_start) confLunchStartStr = toSafeStr(dayCfg.lunch_start).trim()
        if (dayCfg.lunch_end) confLunchEndStr = toSafeStr(dayCfg.lunch_end).trim()
      }
    } catch (_) {}
  }
  if (!confLunchStartStr) confLunchStartStr = '12:00'
  if (!confLunchEndStr) confLunchEndStr = '13:00'

  const confLunchStartMin = timeToMinutes(confLunchStartStr) || 12 * 60
  const confLunchEndMin = timeToMinutes(confLunchEndStr) || 13 * 60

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

  // SEM REGISTRO DO DIA: logout não abre folha nova (evita registro anômalo).
  if (!trackingRecord) {
    return e.json(200, {
      success: true,
      registered: false,
      reason: 'SEM_REGISTRO_HOJE',
      message: 'SEM PONTO ABERTO HOJE. SAÍDA NÃO REGISTRADA NO LOGOUT.',
    })
  }

  const e1 = toSafeStr(trackingRecord.getString('entry_1')).trim()
  const s1 = toSafeStr(trackingRecord.getString('exit_1')).trim()
  const s2 = toSafeStr(trackingRecord.getString('exit_2')).trim()

  // TIPO DE SAÍDA INFERIDO DO HORÁRIO (nunca pela sequência fixa de slots):
  // - Na janela do almoço (até 15 min antes de lunch_start, até o fim da janela)
  //   e a saída de almoço ainda vazia → SAIDA_ALMOCO (só se houver entrada pela manhã).
  // - Caso contrário → SAIDA (fim de expediente/tarde).
  const inLunchWindow = nowMinutes >= confLunchStartMin - 15 && nowMinutes < confLunchEndMin
  let targetEvent = 'SAIDA'
  if (inLunchWindow && !s1 && e1) {
    targetEvent = 'SAIDA_ALMOCO'
  }

  // Slot-alvo pela semântica do evento (não pela sequência)
  const targetField = targetEvent === 'SAIDA_ALMOCO' ? 'exit_1' : 'exit_2'
  const slotAlreadyFilled = targetEvent === 'SAIDA_ALMOCO' ? !!s1 : !!s2

  // Já tem essa saída gravada: nunca grava duas (mesmo depois do debounce)
  if (slotAlreadyFilled) {
    return e.json(200, {
      success: true,
      registered: false,
      reason: 'JA_REGISTRADO',
      message: 'SAÍDA JÁ REGISTRADA PARA HOJE. NENHUM NOVO REGISTRO CRIADO.',
    })
  }

  // Sem entrada no dia: não faz sentido gravar saída
  if (targetEvent === 'SAIDA' && !e1) {
    return e.json(200, {
      success: true,
      registered: false,
      reason: 'SEM_ENTRADA',
      message: 'SEM ENTRADA REGISTRADA HOJE. SAÍDA NÃO REGISTRADA NO LOGOUT.',
    })
  }

  // ANTI-DUPLICIDADE (mesma janela de 10 minutos desde a última marcação)
  const lastEventTime = toSafeStr(trackingRecord.getString('last_event_time')).trim()
  const lastEventMinutes = timeToMinutes(lastEventTime)
  if (lastEventMinutes !== null) {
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

  // Grava a saída no slot correspondente ao TIPO inferido
  if (targetEvent === 'SAIDA_ALMOCO') {
    trackingRecord.set('exit_1', currentTimeStr)
  } else {
    trackingRecord.set('exit_2', currentTimeStr)
  }
  trackingRecord.set('unidade', collabUnidade)
  trackingRecord.set('source', 'PONTO_PRODUCAO')
  trackingRecord.set('last_event', targetEvent)
  trackingRecord.set('last_event_time', currentTimeStr)

  // Recalcula total_worked_minutes (mesma regra do quiosque/login)
  const currentE1 = trackingRecord.getString('entry_1')
  const currentS1 = trackingRecord.getString('exit_1')
  const currentE2 = trackingRecord.getString('entry_2')
  const currentS2 = trackingRecord.getString('exit_2')

  const mE1 = timeToMinutes(currentE1)
  const mS1 = timeToMinutes(currentS1)
  const mE2 = timeToMinutes(currentE2)
  const mS2 = timeToMinutes(currentS2)

  let totalMinutes = 0
  if (mE1 !== null && mS1 !== null && mS1 > mE1) {
    totalMinutes += mS1 - mE1
  }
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
      message: `FALHA AO REGISTRAR SAÍDA NO BANCO DE DADOS: ${raw}`,
    })
  }

  const eventLabels = {
    SAIDA_ALMOCO: 'SAÍDA PARA ALMOÇO',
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
    message: `${eventLabels[targetEvent] || targetEvent} REGISTRADA AUTOMATICAMENTE NO LOGOUT ÀS ${currentTimeStr}.`,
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
