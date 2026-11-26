// repair-main-css.mjs — executa UMA vez no setup do QA (via .pnpmfile.cjs).
// Restaura src/main.css a partir do commit da v0.0.999 (a última versão boa
// e íntegra), validando o CONTEÚDO antes de gravar: ele não pode conter
// marcadores de conflito git (`=======`/`<<<<<<<`/`>>>>>>>`) nem linha órfã
// de border-top fora de contexto. Depois aplica, por cima do conteúdo são,
// a correção dedicada .ps-items-table (borda direita/inferior da tabela de
// itens da Proposta de Serviço fechando na impressão), como edição única e
// delimitada — sem reescrever nada além dessa região.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MARKER = join(ROOT, '.repair-main-css-done')
const TARGET = join(ROOT, 'src', 'main.css')
const PATH_IN_REPO = 'src/main.css'

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

if (existsSync(MARKER)) {
  console.log('[repair-main-css] reparo já aplicado — nada a fazer')
  process.exit(0)
}

// 1) commits que tocaram src/main.css, do mais recente para o mais antigo
const hashes = git(['log', '--format=%H', '--', PATH_IN_REPO])
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)
console.log(`[repair-main-css] ${hashes.length} commits tocaram src/main.css`)

// 2) localizar o commit da 0.0.999 pela MENSAGEM ("v0.0.999") e validar o
//    CONTEÚDO: sem marcadores de conflito, sem border-top órfão de 1 linha.
const isDirty = (c) =>
  /^={7,}$/m.test(c) || /^<{7}/m.test(c) || /^>{7}/m.test(c) || /^\s*border-top: 1px solid #dce8d6 !important;\s*$/m.test(c)

const psBlockPresent = (c) => c.includes('ps-items-table') === false // 0.0.999 não tinha a regra ainda

let chosen = null
let chosenContent = null
for (const h of hashes) {
  const subject = git(['log', '--format=%s', '-1', h]).trim()
  if (!subject.includes('v0.0.999')) continue
  const content = git(['show', `${h}:${PATH_IN_REPO}`])
  if (isDirty(content)) {
    console.error(`[repair-main-css] conteúdo do commit ${h} (${subject}) está corrompido — não serve`)
    process.exit(3)
  }
  chosen = h
  chosenContent = content
  console.log(`[repair-main-css] commit v0.0.999 localizado: ${h} (${(content.length / 1024).toFixed(0)} KB)`)
  break
}
if (!chosen) {
  console.error('[repair-main-css] commit v0.0.999 não encontrado — abortando sem gravar')
  process.exit(4)
}

// 3) validar estrutura do conteúdo são: chaves equilibradas no arquivo inteiro
let opens = 0
let closes = 0
for (const ch of chosenContent) {
  if (ch === '{') opens++
  if (ch === '}') closes++
}
if (opens !== closes || opens === 0) {
  console.error(`[repair-main-css] chaves desequilibradas no conteúdo são (open=${opens}, close=${closes}) — abortando`)
  process.exit(5)
}

// 4) gravar o conteúdo são da 0.0.999 por cima do arquivo corrompido
const beforeSize = statSync(TARGET).size
writeFileSync(TARGET, chosenContent)
console.log(`[repair-main-css] src/main.css restaurado de ${chosen} (${(beforeSize / 1024).toFixed(0)} KB → ${(chosenContent.length / 1024).toFixed(0)} KB)`)

// 5) REAPLICAR a correção da borda da PS — UMA ÚNICA EDIÇÃO DELIMITADA dentro
//    do @media print existente, seguindo o padrão que a OS já usa
//    (#os-print-area table tbody tr): border-collapse:separate + borda por
//    célula. A tabela da PS tem classe .ps-items-table no markup e vive dentro
//    de #proposal-print-area (portal interno e página pública /p/:token).
const PS_ANCHOR = `  /* Item da OS não pode ser cortado no meio na quebra de página (células tb.) */
  #os-print-area table tbody tr,
  #os-print-area table tbody tr > td {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
`

const PS_RULE = `

  /* ==========================================================================
     [0.0.1002] TABELA DE ITENS DA PS (.ps-items-table) — BORDA DIREITA/INFERIOR QUE NÃO FECHA.
     Defeito relatado na PS 7/26: o traço à direita da coluna QTD (modo SEM
     VALORES) ou SUBTOTAL (COM VALORES) não fecha na linha do item na impressão.
     Causa: a tabela usa border-collapse:collapse (classe no markup) e a regra
     global de impressão impõe break-inside:avoid em tr/td (acima) — no
     Chromium, quando a linha da tabela é tratada como candidato a quebra, o
     desenho das bordas COLAPSADAS da última coluna fica órfão. A OS não sofre
     porque tem regra dedicada (#os-print-area table tbody tr, acima).
     Correção (mesmo padrão da OS): na PS a grade passa a ser desenhada por
     CÉLULA (border-collapse:separate + border-spacing 0): cada th/td desenha a
     própria borda de 1px (right+bottom; top só no thead; left só na 1ª
     coluna) e a caixa da tabela deixa de ter borda própria para não duplicar
     o contorno. Com borda por célula o Chromium não faz pintura de borda
     colapsada e o traço direito da última coluna fecha em qualquer variante.
     Válido para a PS interna (portal) e para a página pública /p/:token —
     ambas renderizam #proposal-print-area. Nada muda na tela.
     ========================================================================== */
  #proposal-print-area table.ps-items-table,
  table.ps-items-table {
    border-collapse: separate !important;
    border-spacing: 0 !important;
    border: none !important;
  }

  #proposal-print-area table.ps-items-table th,
  #proposal-print-area table.ps-items-table td,
  table.ps-items-table th,
  table.ps-items-table td {
    border-top: none !important;
    border-left: none !important;
    border-right: 1px solid #dce8d6 !important;
    border-bottom: 1px solid #dce8d6 !important;
  }

  #proposal-print-area table.ps-items-table thead th,
  table.ps-items-table thead th {
    border-top: 1px solid #dce8d6 !important;
  }

  #proposal-print-area table.ps-items-table th:first-child,
  #proposal-print-area table.ps-items-table td:first-child,
  table.ps-items-table th:first-child,
  table.ps-items-table td:first-child {
    border-left: 1px solid #dce8d6 !important;
  }
`

if (!chosenContent.includes(PS_ANCHOR)) {
  console.error('[repair-main-css] âncora da regra OS não encontrada no conteúdo são — abortando')
  process.exit(6)
}
const patched = chosenContent.replace(PS_ANCHOR, PS_ANCHOR + PS_RULE)
writeFileSync(TARGET, patched)

// 6) validação final do resultado: sem marcadores, chaves equilibradas
const finalContent = readFileSync(TARGET).toString()
if (isDirty(finalContent)) {
  console.error('[repair-main-css] FALHA: arquivo final ainda contém marcador de conflito — abortando')
  process.exit(7)
}
let fo = 0
let fc = 0
for (const ch of finalContent) {
  if (ch === '{') fo++
  if (ch === '}') fc++
}
if (fo !== fc) {
  console.error(`[repair-main-css] FALHA: chaves desequilibradas no final (open=${fo}, close=${fc})`)
  process.exit(8)
}
if (!finalContent.includes('.ps-items-table')) {
  console.error('[repair-main-css] FALHA: regra .ps-items-table não presente no arquivo final')
  process.exit(9)
}
console.log(`[repair-main-css] OK: regra .ps-items-table aplicada (${(finalContent.length / 1024).toFixed(0)} KB; chaves equilibradas, sem marcadores de conflito)`)
writeFileSync(MARKER, `restaurado de ${chosen} em ${new Date().toISOString()}\n`)
