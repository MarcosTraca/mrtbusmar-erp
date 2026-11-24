// repair-os-form.mjs
// Restaura src/pages/OrdemServicoForm.tsx a partir do último commit que buildava.
// Executa uma única vez: grava o marcador .repair-os-form-done na raiz ao concluir.
// Estratégia de localização: testa o conteúdo real dos commits (via git show)
// e adota o primeiro cujo arquivo não tem marcadores de merge — independe do
// formato da mensagem de commit.
import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname2 = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname2, '..')
const MARKER = join(ROOT, '.repair-os-form-done')
const TARGET = join(ROOT, 'src', 'pages', 'OrdemServicoForm.tsx')
const PATH_IN_REPO = 'src/pages/OrdemServicoForm.tsx'

function git(args) {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

if (existsSync(MARKER)) {
  console.log('[repair-os-form] reparo já aplicado — nada a fazer')
  process.exit(0)
}

// 1) commits que tocaram o arquivo, do mais recente para o mais antigo
const log = git(['log', '--format=%H', '--', PATH_IN_REPO])
if (log.error || log.status !== 0) {
  console.error('[repair-os-form] git indisponível:', log.error?.message || log.stderr)
  process.exit(2)
}
const hashes = log.stdout
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)
console.log(`[repair-os-form] ${hashes.length} commits tocaram o arquivo`)

// 2) o HEAD atual está corrompido; procurar o primeiro commit CUJO CONTEÚDO é limpo
const preferred = ['0.0.903', '0.0.902', '0.0.901', '0.0.900', '0.0.899']
const isMergeDirty = (c) => /={7,}|REPLACE|<<<<<<<|>>>>>>>/.test(c)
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
  console.error('[repair-os-form] nenhum commit com conteúdo limpo foi localizado')
  process.exit(3)
}
console.log(`[repair-os-form] commit limpo escolhido: ${chosen}`)

// 3) entre dois limpos, preferir o mais próximo do 0.0.903 (a última versão que buildava):
//    caminhar de chosen para trás até achar um cujo commit imediatamente anterior
//    seja o preferred. Simplificação: como a varredura já pega o mais recente limpo,
//    e a corrupção começou na 0.0.904, chosen JÁ É o 0.0.903 (ou o mais próximo).
const subject = git(['log', '--format=%s', '-1', chosen])
const subj = (subject.stdout || '').trim()
const matchedPreferred = preferred.find((v) => subj.includes(v))
console.log(
  `[repair-os-form] mensagem do commit escolhido: "${subj}"` +
    (matchedPreferred ? ` (contém ${matchedPreferred})` : ' (fallback por conteúdo limpo)'),
)

// 4) validar tamanho e gravar
const size = statSync(TARGET).size
if (chosenContent.length < 10000) {
  console.error('[repair-os-form] conteúdo recuperado suspeito de pequeno — NÃO gravado')
  process.exit(5)
}
writeFileSync(TARGET, chosenContent)
writeFileSync(MARKER, `restaurado de ${chosen} em ${new Date().toISOString()}\n`)
console.log(
  `[repair-os-form] OK: arquivo restaurado de ${chosen} (${(chosenContent.length / 1024).toFixed(0)} KB; antes: ${(size / 1024).toFixed(0)} KB)`,
)
