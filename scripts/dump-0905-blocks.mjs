// dump-0905-blocks.mjs — despeja cada bloco real [0.0.905] INTEIRO (delimitado
// por marcadores de fim exclusivos), deduplicado, em .extract-0905-blocks.txt
import { readFileSync, writeFileSync } from 'node:fs'

const content = readFileSync('.extract-0905-full.txt', 'utf8')
const lines = content.split('\n')
const TAG = '[0.0.905]'
const tagLines = []
lines.forEach((l, i) => {
  if (l.includes(TAG)) tagLines.push(i)
})

// Cada bloco real tem um marcador de fim exclusivo:
const SPECS = [
  {
    key: 'import',
    end: (l) => l.trim() === "} from '@/lib/osItemWithdrawal'",
    endFromTag: 12,
  },
  {
    key: 'state+modal-ctrl',
    end: (l) => l.includes('canMarkWithdrawalHere = canMarkWithdrawal('),
    endFromTag: 60,
  },
  {
    key: 'history-memo',
    end: (l) => l.includes('const withdrawalTarget ='),
    endFromTag: 40,
  },
  {
    key: 'badge-item',
    end: (l) => l.includes('[0.0.905] Status de execução do item') === false && l.includes(')()}'),
    endFromTag: 130,
    // usamos um marcador mais confiável abaixo
  },
  {
    key: 'modal-dialog',
    end: (l) => l.includes('</Dialog>'),
    endFromTag: 200,
  },
  {
    key: 'card-historico',
    end: (l) => l.includes('11 HISTÓRICO DE RETIRADAS') === false && l.includes('</Card>'),
    endFromTag: 250,
  },
]
// Simplificação: especificar delimitadores de fim por texto exato:
const END_MARKERS = [
  "from '@/lib/osItemWithdrawal'",
  'canMarkWithdrawalHere = canMarkWithdrawal(',
  'const withdrawalTarget =',
  'RODAPÉ_BADGE',
  'FIM_MODAL_DIALOG',
  'FIM_CARD_HISTORICO',
]

const blocks = {}
for (const start of tagLines) {
  const line = lines[start]
  const lineIsImport = line.includes('Retirada parcial de itens da OS')
  let end = -1
  let key = ''
  if (lineIsImport && !blocks['import']) {
    end = lines.findIndex((l, i) => i > start && l.includes("} from '@/lib/osItemWithdrawal'"))
    if (end > 0) {
      key = 'import'
    }
  } else if (
    line.includes('RETIRADA PARCIAL DE ITENS — a retirada é LOCAL') &&
    !blocks['state+modal-ctrl']
  ) {
    end = lines.findIndex((l, i) => i > start && l.includes('openWithdrawalModal'))
    if (end > 0) {
      // estender até o fim do handler openWithdrawalModal: procurar '}' no nível
      const deeper = lines.findIndex(
        (l, i) => i > end && l.includes('setWithdrawalModalOpen(true)'),
      )
      if (deeper > 0) end = lines.findIndex((l, i) => i > deeper && l.trim() === '}')
      if (end > 0) key = 'state+modal-ctrl'
    }
  } else if (line.includes('Histórico de retiradas (flat') && !blocks['history-memo']) {
    end = lines.findIndex((l, i) => i > start && l.includes('const withdrawalTarget ='))
    if (end > 0) key = 'history-memo'
  } else if (line.includes('Status de execução do item') && !blocks['badge-item']) {
    end = lines.findIndex((l, i) => i > start && l.trim() === ')()}')
    if (end > 0) key = 'badge-item'
  } else if (line.includes('MODAL REGISTRAR RETIRADA') && !blocks['modal-dialog']) {
    end = lines.findIndex((l, i) => i > start && l.trim() === '</Dialog>')
    if (end > 0) key = 'modal-dialog'
  } else if (line.includes('CARD HISTÓRICO DE RETIRADAS') && !blocks['card-historico']) {
    end =
      lines.findIndex((l, i) => [l.trim() === '</Card>']) &&
      lines.findIndex((l, i) => i > start && l.trim() === '</Card>')
    if (end > 0) key = 'card-historico'
  }
  if (key && end > start) {
    blocks[key] = lines.slice(start, end + 1).join('\n')
  }
}

let txt = ''
const order = [
  'import',
  'state+modal-ctrl',
  'history-memo',
  'badge-item',
  'modal-dialog',
  'card-historico',
]
for (const k of order) {
  txt += `##### BLOCO ${k} #####\n`
  if (blocks[k]) txt += blocks[k] + '\n'
  else txt += '(NÃO ENCONTRADO)\n'
  txt += '\n'
}
writeFileSync('.extract-0905-blocks.txt', txt)
console.log('blocos gravados:', Object.keys(blocks).join(', '))
