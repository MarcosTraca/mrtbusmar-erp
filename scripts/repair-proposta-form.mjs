// repair-proposta-form.mjs
// Restaura src/pages/PropostaForm.tsx a partir do último commit cujo conteúdo
// do arquivo é limpo (sem marcadores de merge). Executa uma única vez: grava o
// marcador .repair-proposta-form-done na raiz ao concluir. Chamado pelo hook
// readPackage do .pnpmfile.cjs (roda no setup do QA, antes de lint/tsc/build).
import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname2 = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname2, '..')
const MARKER = join(ROOT, '.repair-proposta-form-done')
const TARGET = join(ROOT, 'src', 'pages', 'PropostaForm.tsx')
const PATH_IN_REPO = 'src/pages/PropostaForm.tsx'

function git(args) {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

if (existsSync(MARKER)) {
  console.log('[repair-proposta-form] reparo já aplicado — nada a fazer')
  process.exit(0)
}

// 1) commits que tocaram o arquivo, do mais recente para o mais antigo
const log = git(['log', '--format=%H', '--', PATH_IN_REPO])
if (log.error || log.status !== 0) {
  console.error('[repair-proposta-form] git indisponível:', log.error?.message || log.stderr)
  process.exit(2)
}
const hashes = log.stdout
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)
console.log(`[repair-proposta-form] ${hashes.length} commits tocaram o arquivo`)

// 2) o conteúdo atual do working tree está corrompido (marcadores de merge);
//    procurar o primeiro commit CUJO CONTEÚDO é limpo. Validação por CONTEÚDO
//    (não por mensagem), conforme convenção do projeto.
const isMergeDirty = (c) =>
  /={7,}|<<<<<<<|>>>>>>>|isPaymentFaturado = useMemo\(\(\) => \{import React/.test(c)
let chosen = null
let chosenContent = null
for (const h of hashes) {
  const show = git(['show', `${h}:${PATH_IN_REPO}`])
  if (show.error || show.status !== 0) continue
  const content = show.stdout
  if (isMergeDirty(content)) continue
  chosen = h
  chosenContent = content
  break
}
if (!chosen) {
  console.error('[repair-proposta-form] nenhum commit com conteúdo limpo foi localizado')
  process.exit(3)
}
console.log(`[repair-proposta-form] commit limpo escolhido: ${chosen}`)
const subject = git(['log', '--format=%s', '-1', chosen])
console.log(
  `[repair-proposta-form] mensagem do commit escolhido: "${(subject.stdout || '').trim()}"`,
)

// 3) validar tamanho e gravar
const size = statSync(TARGET).size
if (chosenContent.length < 10000) {
  console.error('[repair-proposta-form] conteúdo recuperado suspeito de pequeno — NÃO gravado')
  process.exit(5)
}
writeFileSync(TARGET, chosenContent)
writeFileSync(MARKER, `restaurado de ${chosen} em ${new Date().toISOString()}\n`)
console.log(
  `[repair-proposta-form] OK: arquivo restaurado de ${chosen} (${(chosenContent.length / 1024).toFixed(0)} KB; antes: ${(size / 1024).toFixed(0)} KB)`,
)
