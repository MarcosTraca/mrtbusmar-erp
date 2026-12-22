// [0.0.1382] Executa o reparo uma vez (equivale a scripts/repair-os-form.mjs).
import { spawnSync } from 'node:child_process'
const r = spawnSync(process.execPath, ['scripts/repair-os-form.mjs'], { stdio: 'inherit' })
process.exit(r.status ?? 1)
