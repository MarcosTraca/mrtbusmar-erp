// dump-0905-v2.mjs — despeja os blocos que faltam (badge-item, card-historico)
// e os trechos dependentes (withdrawalTarget, withdrawalTotal/Remaining/Withdrawn,
// handleConfirmWithdrawal), delimitando por âncoras exclusivas.
import { readFileSync } from 'node:fs'

const content = readFileSync('.extract-0905-full.txt', 'utf8')
const lines = content.split('\n')

function findFirst(pattern, from = 0) {
  for (let i = from; i < lines.length; i++) {
    if (lines[i].includes(pattern)) return i
  }
  return -1
}

function dump(label, start, len) {
  console.log(`===== ${label} (linha ${start + 1}) =====`)
  if (start < 0) { console.log('(NÃO ENCONTRADO)'); return }
  console.log(lines.slice(start, start + len).join('\n'))
  console.log('')
}

// 1) trecho withdrawalTarget / withdrawalTotal / withdrawalRemaining / withdrawalWithdrawn
const historyMemoStart = findFirst('Histórico de retiradas (flat')
const targetStart = findFirst('const withdrawalTarget =', historyMemoStart)
dump('TARGET (ctx)', targetStart - 2, 80)

// 2) handleConfirmWithdrawal — achar a definição (não a chamada)
let handleConfirmStart = -1
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('handleConfirmWithdrawal') && (lines[i].includes('const') || lines[i].includes('function'))) { handleConfirmStart = i; break }
}
dump('HANDLE CONFIRM (ctx)', handleConfirmStart - 4, 80)

// 3) badge-item — do comentário até o fim do IIFE
const badgeStart = findFirst('Status de execução do item + retirada por peça')
dump('BADGE ITEM (ctx)', badgeStart, 170)

// 4) card-historico — do comentário até o fim do Card
const histCardStart = findFirst('CARD HISTÓRICO DE RETIRADAS')
dump('CARD HISTORICO (ctx)', histCardStart, 200)
