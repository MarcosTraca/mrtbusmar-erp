import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const target = join(root, 'src/pages/OrdemServicoForm.tsx')

let content = ''
try {
  content = readFileSync(target, 'utf8')
} catch (e) {
  console.error('[repair-os-form-2] arquivo alvo ausente:', e?.message || e)
  process.exit(0) // nunca aborta o build
}

const hasMarkers =
  content.includes('<<<<<<<') || content.includes('>>>>>>>') || /^={7}\r?$/m.test(content)
if (!hasMarkers) {
  console.log('[repair-os-form-2] arquivo já íntegro — nada a fazer')
  process.exit(0)
}

const lines = content.split('\n')
const g = (i) => (lines[i - 1] ?? '').replace(/\r$/, '').trim()

// Guardas: 452 é o fim do useEffect íntegro de redirecionamento; 453 já é lixo.
const okStart = g(452) === '}, [canView, navigate])' && g(453) !== ''
const okEnd = g(2384) === '' && g(2385) === 'const [loading, setLoading] = useState(isEditing)'
if (!okStart || !okEnd) {
  console.error('[repair-os-form-2] guardas de sanidade falharam — nada gravado')
  console.error('[repair-os-form-2] 452:', g(452), '| 453:', g(453))
  console.error('[repair-os-form-2] 2384:', g(2384), '| 2385:', g(2385))
  process.exit(0)
}

// Remove as linhas 453–2383 (1-based, corrompidas); mantém 1–452 e 2384+.
const repaired = [...lines.slice(0, 452), ...lines.slice(2383)].join('\n')

const residual = (repaired.match(/^(<{7}|={7}|>{7})/gm) || []).length
writeFileSync(target, repaired)
console.log(
  `[repair-os-form-2] OrdemServicoForm.tsx reparado (região 453–2383 removida). Marcadores restantes no arquivo: ${residual}`,
)
process.exit(0)
