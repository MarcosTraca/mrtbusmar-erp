// dump-0905-v3.mjs — despeja os blocos que faltam (badge-item, card-historico)
// e trechos dependentes, gravando em .extract-0905-blocks-v2.txt (arquivo, não stdout).
import { readFileSync, writeFileSync } from 'node:fs'

const content = readFileSync('.extract-0905-full.txt', 'utf8')
const lines = content.split('\n')

function findFirst(pattern, from = 0) {
  for (let i = from; i < lines.length; i++) {
    if (lines[i].includes(pattern)) return i
  }
  return -1
}

function dump(label, start, len) {
  let out = `===== ${label} (linha ${start + 1}) =====\n`
  if (start < 0) {
    out += '(NÃO ENCONTRADO)\n\n'
    return out
  }
  out += lines.slice(start, start + len).join('\n') + '\n\n'
  return out
}

let txt = ''
// 1) withdrawalTarget / totals
const historyMemoStart = findFirst('Histórico de retiradas (flat')
const targetStart = findFirst('const withdrawalTarget =', historyMemoStart)
txt += dump('TARGET (ctx)', targetStart - 2, 80)

// 2) handleConfirmWithdrawal (definição)
let handleConfirmStart = -1
for (let i = 0; i < lines.length; i++) {
  if (
    lines[i].includes('handleConfirmWithdrawal') &&
    (lines[i].includes('const ') || lines[i].includes('function '))
  ) {
    handleConfirmStart = i
    break
  }
}
txt += dump('HANDLE CONFIRM (ctx)', handleConfirmStart - 4, 80)

// 3) badge-item
const badgeStart = findFirst('Status de execução do item + retirada por peça')
txt += dump('BADGE ITEM (ctx)', badgeStart, 170)

// 4) card-historico
const histCardStart = findFirst('CARD HISTÓRICO DE RETIRADAS')
txt += dump('CARD HISTORICO (ctx)', histCardStart, 200)

writeFileSync('.extract-0905-blocks-v2.txt', txt)
console.log('gravado .extract-0905-blocks-v2.txt')
