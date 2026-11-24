// extract-0905-blocks.mjs
// Extrai os blocos marcados com [0.0.905] do OrdemServicoForm.tsx dos commits
// corrompidos no histórico git (0.0.905–0.0.929), validando CONTEÚDO.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const PATH_IN_REPO = 'src/pages/OrdemServicoForm.tsx'

function git(args) {
  return spawnSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
}

// 1) commits que tocaram o arquivo, do mais recente para o mais antigo
const log = git(['log', '--format=%H', '--', PATH_IN_REPO])
const hashes = log.stdout
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)
console.log(`${hashes.length} commits tocaram o arquivo`)

// 2) para cada commit, contar ocorrências de [0.0.905] no CONTEÚDO do arquivo
//    (o commit escolhido é o que tem MAIS ocorrências — é a feature mais completa)
const TAG = '[0.0.905]'
const candidates = []
for (const h of hashes) {
  const show = git(['show', `${h}:${PATH_IN_REPO}`])
  if (show.error || show.status !== 0) continue
  const content = show.stdout
  const count = content.split(TAG).length - 1
  if (count > 0) candidates.push({ h, count, content })
  if (candidates.length >= 8) break
}
candidates.sort((a, b) => b.count - a.count)
console.log('commits com [0.0.905] (h, count):')
for (const c of candidates) console.log(`  ${c.h} ${c.count}`)
const best = candidates[0]
if (!best) {
  console.error('NENHUM commit com [0.0.905] no conteúdo')
  process.exit(1)
}
console.log(`\nESCOLHIDO: ${best.h} com ${best.count} ocorrências de [0.0.905]`)

// 3) isolar as linhas dos blocos [0.0.905]: cada bloco é um conjunto contíguo
//    de linhas que contém a tag ou faz parte do mesmo statement marcado.
//    Estratégia: pegar cada linha que contém a tag e ± 400 linhas de contexto
//    (com sobreposição), e gravar em um arquivo de inspeção.
const lines = best.content.split('\n')
const tagLines = []
lines.forEach((l, i) => {
  if (l.includes(TAG)) tagLines.push(i)
})
console.log(`linhas com a tag: ${tagLines.length}`)
for (const i of tagLines) console.log(`  linha ${i + 1}: ${lines[i].trim().slice(0, 160)}`)
writeFileSync(
  '.extract-taglines.txt',
  tagLines.map((i) => `${i + 1}: ${lines[i].trim()}`).join('\n'),
)
writeFileSync('.extract-0905-full.txt', best.content)
console.log('conteúdo completo do commit escolhido gravado em .extract-0905-full.txt')
