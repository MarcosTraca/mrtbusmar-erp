// inspect-0905-context.mjs — para cada linha com a tag [0.0.905], imprime as
// próximas linhas; deduplica sequências idênticas para revelar os blocos REAIS
// (distintos) entre o lixo duplicado da corrupção.
import { readFileSync, writeFileSync } from 'node:fs'

const content = readFileSync('.extract-0905-full.txt', 'utf8')
const lines = content.split('\n')
const TAG = '[0.0.905]'
const tagLines = []
lines.forEach((l, i) => {
  if (l.includes(TAG)) tagLines.push(i)
})

const CTX = 14
const seen = new Map()
const out = []
for (const start of tagLines) {
  const block = lines
    .slice(start, start + CTX)
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
  if (seen.has(block)) {
    seen.set(block, seen.get(block) + 1)
    continue
  }
  seen.set(block, 1)
  out.push({ start, block })
}
let txt = `total tags: ${tagLines.length} | blocos distintos: ${out.length}\n\n`
for (const { start, block } of out) {
  const n = seen.get(Array.from(seen.keys()).find((k) => k === block))
  txt += `===== linha ${start + 1} =====\n${block}\n\n`
}
writeFileSync('.extract-0905-contexts.txt', txt)
console.log(`blocos distintos: ${out.length} — gravado em .extract-0905-contexts.txt`)
