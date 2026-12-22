// [0.0.1384] Executa o reparo do OrdemServicoForm.tsx uma vez (equivale a
// scripts/repair-os-form.mjs). Uso manual: node scripts/run-repair-once.mjs
import { spawnSync } from 'node:child_process'
const r = spawnSync(process.execPath, ['scripts/repair-os-form.mjs'], { stdio: 'inherit' })
process.exit(r.status ?? 1)
