/// <reference path="../pb_data/types.d.ts" />

/**
 * Endpoint para definição / atualização do PIN DO PONTO do colaborador (4 a 6 dígitos).
 * Apenas administradores ou gestores autorizados podem definir o PIN.
 * O PIN é gravado como hash sha256 no campo pin_ponto da coleção sellers.
 * Rota: POST /backend/v1/mrt/set-collaborator-pin
 */
routerAdd('POST', '/backend/v1/mrt/set-collaborator-pin', (e) => {
  const toSafeStr = (v) => {
    if (v === undefined || v === null) return ''
    const s = String(v)
    if (s.indexOf('function') !== -1 && s.indexOf('[native code]') !== -1) return ''
    return s
  }

  const extractAuthEmail = (authRec) => {
    if (!authRec) return ''
    try {
      if (typeof authRec.getString === 'function') {
        const val = authRec.getString('email')
        if (val) return toSafeStr(val).trim().toLowerCase()
      }
    } catch (_) {}
    try {
      const p = authRec.email
      if (p && typeof p !== 'function') {
        const s = toSafeStr(p).trim().toLowerCase()
        if (s && s.indexOf('@') !== -1) return s
      }
    } catch (_) {}
    return ''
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

  const isUserPermitted = (authRec) => {
    if (!authRec) return false
    const emailStr = extractAuthEmail(authRec)
    let roleStr = ''
    try {
      if (typeof authRec.getString === 'function') {
        roleStr = toSafeStr(authRec.getString('role')).toLowerCase()
      }
    } catch (_) {}

    if (
      emailStr === 'marcostraca@icloud.com' ||
      emailStr === 'marcos@mrtbusmar.com.br' ||
      (emailStr && emailStr.indexOf('admin') !== -1) ||
      roleStr === 'admin'
    ) {
      return true
    }

    try {
      let sellerRec = null
      try {
        sellerRec = $app.findFirstRecordByFilter(
          'sellers',
          `email = '${emailStr}' || user_account = '${authRec.id}'`,
        )
      } catch (_) {
        sellerRec = null
      }
      if (sellerRec) {
        if (sellerRec.getBool('can_reset_password') === true) return true
        const role = toSafeStr(sellerRec.getString('role')).toLowerCase()
        const deptId = toSafeStr(sellerRec.getString('department')).trim()
        let deptName = ''
        if (deptId) {
          try {
            const d = $app.findRecordById('departments', deptId)
            if (d) deptName = toSafeStr(d.getString('name')).toLowerCase()
          } catch (_) {}
        }
        if (
          role.indexOf('admin') !== -1 ||
          deptName.indexOf('admin') !== -1 ||
          role.indexOf('diretor') !== -1 ||
          deptName.indexOf('diretoria') !== -1 ||
          role.indexOf('financ') !== -1 ||
          deptName.indexOf('financ') !== -1
        ) {
          return true
        }
      }
    } catch (_) {}
    return false
  }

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
      message: 'NÃO AUTORIZADO: USUÁRIO NÃO AUTENTICADO.',
    })
  }

  if (!isUserPermitted(authRecord)) {
    return e.json(403, {
      success: false,
      message: 'BLOQUEIO: APENAS ADMINISTRADOR OU GESTOR PODE DEFINIR O PIN DO PONTO.',
    })
  }

  const body = extractBody()
  const sellerId = toSafeStr(body.sellerId).trim()
  const pin = toSafeStr(body.pin).trim()
  const pontoPorPin = body.pontoPorPin !== undefined ? Boolean(body.pontoPorPin) : true
  const unidade = toSafeStr(body.unidade).trim().toUpperCase()

  if (!sellerId) {
    return e.json(400, {
      success: false,
      message: 'IDENTIFICADOR DO COLABORADOR É OBRIGATÓRIO.',
    })
  }

  let seller = null
  try {
    seller = $app.findRecordById('sellers', sellerId)
  } catch (_) {
    return e.json(404, {
      success: false,
      message: 'COLABORADOR NÃO ENCONTRADO.',
    })
  }

  // Se o PIN foi fornecido, deve conter de 4 a 6 dígitos numéricos
  let pinHash = ''
  if (pin) {
    if (!/^\d{4,6}$/.test(pin)) {
      return e.json(400, {
        success: false,
        message: 'O PIN DO PONTO DEVE CONTER ENTRE 4 E 6 DÍGITOS NUMÉRICOS.',
      })
    }
    pinHash = $security.sha256(pin)
    seller.set('pin_ponto', pinHash)
  }

  seller.set('ponto_por_pin', pontoPorPin)
  if (unidade === 'MATRIZ' || unidade === 'FILIAL') {
    seller.set('unidade', unidade)
  }

  try {
    $app.save(seller)
    return e.json(200, {
      success: true,
      hasPin: Boolean(seller.getString('pin_ponto')),
      message: pin ? 'PIN DO PONTO DEFINIDO COM SUCESSO!' : 'CONFIGURAÇÃO DE PONTO ATUALIZADA!',
    })
  } catch (err) {
    const raw = toSafeStr(err && err.message ? err.message : err).toUpperCase()
    return e.json(500, {
      success: false,
      message: `FALHA AO GRAVAR PIN DO COLABORADOR: ${raw}`,
    })
  }
})

/**
 * Endpoint para carregar colaboradores da produção e estado do dia no modo quiosque.
 * Rota pública: GET /backend/v1/mrt/kiosk-colaboradores?unidade=MATRIZ|FILIAL
 */
routerAdd('GET', '/backend/v1/mrt/kiosk-colaboradores', (e) => {
  const toSafeStr = (v) => {
    if (v === undefined || v === null) return ''
    const s = String(v)
    if (s.indexOf('function') !== -1 && s.indexOf('[native code]') !== -1) return ''
    return s
  }

  const requestedUnidade =
    toSafeStr(e.request.url.query().get('unidade')).trim().toUpperCase() === 'FILIAL'
      ? 'FILIAL'
      : 'MATRIZ'

  // Busca todos os colaboradores ativos
  let allSellers = []
  try {
    allSellers = $app.findRecordsByFilter('sellers', 'is_blocked != true', 'name', 200, 0)
  } catch (err) {
    console.log('[KIOSK_COLABORADORES] Erro ao buscar sellers:', err)
    allSellers = []
  }

  // Identifica departamentos de produção
  const deptMap = {}
  try {
    const depts = $app.findRecordsByFilter('departments', 'id != ""', 'name', 100, 0)
    for (let i = 0; i < depts.length; i++) {
      deptMap[depts[i].id] = toSafeStr(depts[i].getString('name')).toUpperCase()
    }
  } catch (_) {}

  // Data atual de Brasília (UTC-3)
  const now = new Date()
  const brOffsetMs = -3 * 60 * 60 * 1000
  const brDate = new Date(now.getTime() + brOffsetMs + now.getTimezoneOffset() * 60 * 1000)
  const dateStr = brDate.toISOString().substring(0, 10)

  // Busca registros de ponto de hoje
  let todayTrackingRecords = []
  try {
    todayTrackingRecords = $app.findRecordsByFilter(
      'time_tracking',
      `date ~ '${dateStr}'`,
      '-updated',
      200,
      0,
    )
  } catch (_) {
    todayTrackingRecords = []
  }

  const trackingMap = {}
  for (let i = 0; i < todayTrackingRecords.length; i++) {
    const rec = todayTrackingRecords[i]
    const sId = rec.getString('seller')
    if (sId && !trackingMap[sId]) {
      trackingMap[sId] = {
        id: rec.id,
        entry_1: toSafeStr(rec.getString('entry_1')),
        exit_1: toSafeStr(rec.getString('exit_1')),
        entry_2: toSafeStr(rec.getString('entry_2')),
        exit_2: toSafeStr(rec.getString('exit_2')),
        unidade: toSafeStr(rec.getString('unidade')),
        last_event: toSafeStr(rec.getString('last_event')),
        last_event_time: toSafeStr(rec.getString('last_event_time')),
      }
    }
  }

  // Filtra colaboradores:
  // - Pertencem à Produção (departamento com PRODUCAO ou role com OPERADOR/PRODUÇÃO/MECÂNICO/TORNEIRO/SOLDA/CORTE)
  //   OU estão configurados como ponto_por_pin = true
  // - Unidade coincide com a unidade selecionada (colaborador.unidade || departamento || MATRIZ)
  const list = []
  for (let i = 0; i < allSellers.length; i++) {
    const s = allSellers[i]
    const sDeptId = toSafeStr(s.getString('department'))
    const deptName = deptMap[sDeptId] || ''
    const role = toSafeStr(s.getString('role')).toUpperCase()
    const name = toSafeStr(s.getString('name')).toUpperCase()
    const explicitPinPonto = s.getBool('ponto_por_pin')
    const hasPinHash = Boolean(s.getString('pin_ponto'))

    const isProducaoDept =
      deptName.indexOf('PRODUÇÃO') !== -1 || deptName.indexOf('PRODUCAO') !== -1
    const isProducaoRole =
      role.indexOf('OPERADOR') !== -1 ||
      role.indexOf('PRODUÇÃO') !== -1 ||
      role.indexOf('PRODUCAO') !== -1 ||
      role.indexOf('MECÂNICO') !== -1 ||
      role.indexOf('MECANICO') !== -1 ||
      role.indexOf('TORNEIRO') !== -1 ||
      role.indexOf('SOLDA') !== -1 ||
      role.indexOf('CORTE') !== -1 ||
      role.indexOf('DOBRA') !== -1 ||
      role.indexOf('GUILHOTINA') !== -1

    if (!isProducaoDept && !isProducaoRole && !explicitPinPonto) {
      continue
    }

    // Resolve unidade do colaborador (campo seller.unidade tem prioridade, fallback pelo departamento, fallback MATRIZ)
    let sUnidade = toSafeStr(s.getString('unidade')).toUpperCase()
    if (!sUnidade || (sUnidade !== 'MATRIZ' && sUnidade !== 'FILIAL')) {
      if (deptName.indexOf('FILIAL') !== -1 || role.indexOf('FILIAL') !== -1) {
        sUnidade = 'FILIAL'
      } else {
        sUnidade = 'MATRIZ'
      }
    }

    // Se a unidade do colaborador é a unidade requisitada no quiosque
    if (sUnidade === requestedUnidade) {
      list.push({
        id: s.id,
        name: name,
        role: role || (isProducaoDept ? 'PRODUÇÃO' : 'COLABORADOR'),
        department: deptName,
        unidade: sUnidade,
        hasPin: hasPinHash,
        pontoPorPin: explicitPinPonto,
        allowed_start: toSafeStr(s.getString('allowed_start')),
        allowed_end: toSafeStr(s.getString('allowed_end')),
        lunch_start: toSafeStr(s.getString('lunch_start')),
        lunch_end: toSafeStr(s.getString('lunch_end')),
        today: trackingMap[s.id] || null,
      })
    }
  }

  // Ordena por nome
  list.sort((a, b) => a.name.localeCompare(b.name))

  return e.json(200, {
    success: true,
    unidade: requestedUnidade,
    date: dateStr,
    serverTime: `${String(brDate.getHours()).padStart(2, '0')}:${String(brDate.getMinutes()).padStart(2, '0')}:${String(brDate.getSeconds()).padStart(2, '0')}`,
    colaboradores: list,
  })
})

/**
 * Endpoint para registro do ponto pelo PIN pessoal com horário oficial do servidor.
 * Rota pública: POST /backend/v1/mrt/kiosk-registrar-ponto
 * Body: { sellerId, pin, kioskUnidade }
 */
routerAdd('POST', '/backend/v1/mrt/kiosk-registrar-ponto', (e) => {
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
    if (!t || typeof t !== 'string' || t.indexOf(':') === -1) return null
    const parts = t.trim().split(':')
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

  const body = extractBody()
  const sellerId = toSafeStr(body.sellerId).trim()
  const pin = toSafeStr(body.pin).trim()
  const kioskUnidade =
    toSafeStr(body.kioskUnidade).trim().toUpperCase() === 'FILIAL' ? 'FILIAL' : 'MATRIZ'

  if (!sellerId) {
    return e.json(400, {
      success: false,
      message: 'COLABORADOR NÃO INFORMADO.',
    })
  }

  if (!pin || !/^\d{4,6}$/.test(pin)) {
    return e.json(400, {
      success: false,
      message: 'DIGITE O PIN PESSOAL (DE 4 A 6 NÚMEROS).',
    })
  }

  let seller = null
  try {
    seller = $app.findRecordById('sellers', sellerId)
  } catch (_) {
    return e.json(404, {
      success: false,
      message: 'COLABORADOR NÃO ENCONTRADO NO SISTEMA.',
    })
  }

  if (seller.getBool('is_blocked') === true) {
    return e.json(403, {
      success: false,
      message:
        'ACESSO BLOQUEADO: COLABORADOR ENCONTRA-SE COM O ACESSO SUSPENSO PELO ADMINISTRADOR.',
    })
  }

  const storedPinHash = toSafeStr(seller.getString('pin_ponto')).trim()
  if (!storedPinHash) {
    return e.json(400, {
      success: false,
      message:
        'PIN DO PONTO AINDA NÃO FOI CADASTRADO PARA ESTE COLABORADOR. PROCURE O ADMINISTRADOR.',
    })
  }

  const providedHash = $security.sha256(pin)
  if (providedHash !== storedPinHash) {
    return e.json(401, {
      success: false,
      message: 'PIN INCORRETO. VERIFIQUE OS DÍGITOS E TENTE NOVAMENTE.',
    })
  }

  // Resolver UNIDADE DO COLABORADOR (A unidade do colaborador é a fonte da verdade)
  let collabUnidade = toSafeStr(seller.getString('unidade')).toUpperCase()
  if (!collabUnidade || (collabUnidade !== 'MATRIZ' && collabUnidade !== 'FILIAL')) {
    // Tenta pelo departamento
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

  // Carrega horários configurados na aba 4 (horários do colaborador)
  let confStartStr = toSafeStr(seller.getString('allowed_start')).trim()
  let confEndStr = toSafeStr(seller.getString('allowed_end')).trim()
  let confLunchStartStr = toSafeStr(seller.getString('lunch_start')).trim()
  let confLunchEndStr = toSafeStr(seller.getString('lunch_end')).trim()

  // Sobrescreve pelos horários específicos do dia caso existam em schedule_by_day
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
        if (dayCfg.start) confStartStr = dayCfg.start.trim()
        if (dayCfg.end) confEndStr = dayCfg.end.trim()
        if (dayCfg.lunch_start) confLunchStartStr = dayCfg.lunch_start.trim()
        if (dayCfg.lunch_end) confLunchEndStr = dayCfg.lunch_end.trim()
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
  const confLunchEndMin = timeToMinutes(confLunchEndStr) || 13 * 60

  // 1. Checagem de folga no dia
  if (isOffDay) {
    return e.json(400, {
      success: false,
      message: 'REGISTRO NÃO PERMITIDO: HOJE É DIA DE FOLGA CONFIGURADO PARA O SEU CADASTRO.',
    })
  }

  // Busca registro de time_tracking de hoje deste colaborador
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

  // DECISÃO AUTOMÁTICA DO EVENTO:
  // Seqüência canônica:
  // Se não tem entry_1 -> ENTRADA
  // Se tem entry_1 e não tem exit_1 -> SAÍDA PARA ALMOÇO
  // Se tem exit_1 e não tem entry_2 -> VOLTA DO ALMOÇO
  // Se tem entry_2 e não tem exit_2 -> SAÍDA (FIM DO EXPEDIENTE)
  // Se tem exit_2 -> EXPEDIENTE JÁ TOTALMENTE ENCERRADO HOJE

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
    return e.json(400, {
      success: false,
      message:
        'TODOS OS 4 REGISTROS DE PONTO DE HOJE JÁ FORAM PREENCHIDOS (ENTRADA, ALMOÇO, VOLTA E SAÍDA).',
    })
  }

  // REGRAS E TOLERÂNCIAS CONFORME ESPECIFICAÇÃO:
  // 1. ENTRADA: Início do expediente, com tolerância de até 4 minutos antes.
  if (targetEvent === 'ENTRADA') {
    const minEntryAllowed = confStartMin - 4
    if (nowMinutes < minEntryAllowed) {
      const allowedTimeFormatted = minutesToTime(minEntryAllowed)
      const diff = minEntryAllowed - nowMinutes
      return e.json(400, {
        success: false,
        message: `REGISTRO DE ENTRADA ANTECIPADO RECUSADO. HORÁRIO CONFIGURADO: ${confStartStr}. PERMITIDO A PARTIR DAS ${allowedTimeFormatted} (TOLERÂNCIA DE 4 MINUTOS ANTES). RESTAM ${diff} MINUTO(S).`,
      })
    }
  }

  // 2. SAÍDA PARA ALMOÇO: Início do almoço, tolerância de até 5 min depois.
  if (targetEvent === 'SAIDA_ALMOCO') {
    // Não pode sair antes da tolerância razoável do almoço (ex.: 15 min antes do horário de almoço)
    if (nowMinutes < confLunchStartMin - 15) {
      return e.json(400, {
        success: false,
        message: `HORÁRIO DE ALMOÇO AINDA NÃO INICIADO. HORÁRIO CONFIGURADO DE ALMOÇO: ${confLunchStartStr}.`,
      })
    }
  }

  // 3. VOLTA DO ALMOÇO: SÓ aceita quando completar os 60 minutos de almoço.
  // Antes disso, negar com a contagem de minutos restantes e o horário exato de retorno em caixa alta.
  if (targetEvent === 'VOLTA_ALMOCO') {
    const s1Min = timeToMinutes(s1)
    if (s1Min !== null) {
      // Duração mínima obrigatória: 60 minutos a partir do momento em que o colaborador de fato bateu o almoço
      const minReturnMinutes = s1Min + 60
      if (nowMinutes < minReturnMinutes) {
        const remainingMinutes = minReturnMinutes - nowMinutes
        const exactReturnTime = minutesToTime(minReturnMinutes)
        return e.json(400, {
          success: false,
          remainingMinutes: remainingMinutes,
          exactReturnTime: exactReturnTime,
          message: `VOLTA DO ALMOÇO RECUSADA: O INTERVALO OBRIGATÓRIO DE 60 MINUTOS AINDA NÃO FOI COMPLETADO. HORÁRIO EXATO DE RETORNO LIBERADO: ${exactReturnTime}. FALTAM ${remainingMinutes} MINUTO(S).`,
        })
      }
    }
  }

  // 4. SAÍDA: Fim do expediente, permitido até 4 min depois do fim previsto sem bloqueio
  if (targetEvent === 'SAIDA') {
    // Se o colaborador tentar bater saída antes do horário previsto (mais de 15 min antes), avisa
    if (nowMinutes < confEndMin - 30) {
      // Caso precise de autorização de saída muito antecipada, ou permite com registro
    }
  }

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

  // Recalcula total_worked_minutes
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
      message: `FALHA AO REGISTRAR PONTO NO BANCO DE DADOS: ${raw}`,
    })
  }

  const eventLabels = {
    ENTRADA: 'ENTRADA',
    SAIDA_ALMOCO: 'SAÍDA PARA ALMOÇO',
    VOLTA_ALMOCO: 'VOLTA DO ALMOÇO',
    SAIDA: 'SAÍDA DO EXPEDIENTE',
  }

  const eventLabel = eventLabels[targetEvent] || targetEvent
  const collabName = toSafeStr(seller.getString('name')).toUpperCase()

  return e.json(200, {
    success: true,
    event: targetEvent,
    eventLabel: eventLabel,
    time: currentTimeStr,
    collabName: collabName,
    unidade: collabUnidade,
    message: `${eventLabel} REGISTRADA ÀS ${currentTimeStr} COM SUCESSO PARA ${collabName}.`,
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
