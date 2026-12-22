// [0.0.1387] Runner de uma execução: chama scripts/repair-os-form.mjs e imprime
// se o arquivo alvo ficou sem marcadores de conflito. Idempotente e sem efeito
// colateral além do próprio reparo.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const target = resolve(here, '..', 'src/pages/OrdemServicoForm.tsx')

await import('./repair-os-form.mjs')

const text = readFileSync(target, 'utf8')
const markers = text.includes('<<<<<<<') || text.includes('>>>>>>>') || /^={7}\r?$/m.test(text)
console.log(`[repair-runner] alvo ainda tem marcadores: ${markers}`)
