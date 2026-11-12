/// <reference path="../pb_data/types.d.ts" />

/**
 * Bloqueio de duplicidade de cliente (ERP MRT Busmar).
 * Em create E update de clients:
 *  - CNPJ/CPF iguais a outro cadastro -> bloqueia (dígitos normalizados);
 *  - NOME igual a outro cadastro -> bloqueia (trim, maiúsculas, sem acentos).
 * O próprio registro em edição é ignorado (compara id diferente).
 * Aviso no formato dos avisos do sistema (maiúsculas).
 * NOTA Goja: toda a lógica INLINE nos callbacks — declarações top-level não
 * são visíveis dentro dos callbacks (deploy rejeita).
 */

onRecordCreateRequest((e) => {
  var record = e.record
  var currentId = ''

  function onlyDigits(value) {
    var s = String(value == null ? '' : value)
    var out = ''
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i)
      if (ch >= '0' && ch <= '9') out += ch
    }
    return out
  }

  function normalizeName(value) {
    var s = String(value == null ? '' : value).trim()
    s = s.toUpperCase()
    try {
      s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    } catch (_) {
      s = s
        .replace(/[ÁÀÂÃÄ]/g, 'A')
        .replace(/[ÉÈÊË]/g, 'E')
        .replace(/[ÍÌÎÏ]/g, 'I')
        .replace(/[ÓÒÔÕÖ]/g, 'O')
        .replace(/[ÚÙÛÜ]/g, 'U')
        .replace(/[Ç]/g, 'C')
    }
    return s.replace(/\s+/g, ' ')
  }

  function findDuplicate(field, value, message) {
    var records = $app.findRecordsByFilter('clients', field + ' = "' + value + '"', '', 2, 0)
    for (var i = 0; i < records.length; i++) {
      var r = records[i]
      if (currentId === '' || r.id !== currentId) {
        throw new BadRequestError(message)
      }
    }
  }

  var cnpj = onlyDigits(record.getString('cnpj'))
  var cpf = onlyDigits(record.getString('cpf'))
  var name = normalizeName(record.getString('name'))

  if (name !== '') {
    findDuplicate('name', name, 'JÁ EXISTE CADASTRO COM ESTE NOME')
  }
  if (cnpj !== '') {
    findDuplicate('cnpj', cnpj, 'JÁ EXISTE CADASTRO COM ESTE CNPJ')
  }
  if (cpf !== '') {
    findDuplicate('cpf', cpf, 'JÁ EXISTE CADASTRO COM ESTE CPF')
  }

  e.next()
}, 'clients')

onRecordUpdateRequest((e) => {
  var record = e.record
  var currentId = record.id

  function onlyDigits(value) {
    var s = String(value == null ? '' : value)
    var out = ''
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i)
      if (ch >= '0' && ch <= '9') out += ch
    }
    return out
  }

  function normalizeName(value) {
    var s = String(value == null ? '' : value).trim()
    s = s.toUpperCase()
    try {
      s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    } catch (_) {
      s = s
        .replace(/[ÁÀÂÃÄ]/g, 'A')
        .replace(/[ÉÈÊË]/g, 'E')
        .replace(/[ÍÌÎÏ]/g, 'I')
        .replace(/[ÓÒÔÕÖ]/g, 'O')
        .replace(/[ÚÙÛÜ]/g, 'U')
        .replace(/[Ç]/g, 'C')
    }
    return s.replace(/\s+/g, ' ')
  }

  function findDuplicate(field, value, message) {
    var records = $app.findRecordsByFilter(
      'clients',
      'id != "' + currentId + '" && ' + field + ' = "' + value + '"',
      '',
      2,
      0,
    )
    for (var i = 0; i < records.length; i++) {
      throw new BadRequestError(message)
    }
  }

  var cnpj = onlyDigits(record.getString('cnpj'))
  var cpf = onlyDigits(record.getString('cpf'))
  var name = normalizeName(record.getString('name'))

  if (name !== '') {
    findDuplicate('name', name, 'JÁ EXISTE CADASTRO COM ESTE NOME')
  }
  if (cnpj !== '') {
    findDuplicate('cnpj', cnpj, 'JÁ EXISTE CADASTRO COM ESTE CNPJ')
  }
  if (cpf !== '') {
    findDuplicate('cpf', cpf, 'JÁ EXISTE CADASTRO COM ESTE CPF')
  }

  e.next()
}, 'clients')
