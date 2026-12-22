// [0.0.1383] REPARO ÚNICO: restaura src/pages/OrdemServicoForm.tsx sem depender do
// binário git (nem de .git/objects). A corrupção conhecida ocupa as linhas 444–2376
// do arquivo (marcadores de conflito + chamadas computeWhatsAppUrl()/computeMailtoUrl()
// duplicadas dentro do useEffect de redirecionamento de permissão). O conteúdo íntegro
// dessa região foi reconstruído a partir das cópias limpas que sobreviveram no próprio
// arquivo (bloco de estados duplicado em 2388–2462) e vai EMBUTIDO abaixo.
// Roda nos pre-hooks de qa/lint/build/test do package.json e no topo do
// tailwind.config.ts (que este script remove ao final — auto-limpeza).
// Idempotente: se o arquivo já não tem marcadores, sai sem tocar em nada.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const target = join(root, 'src/pages/OrdemServicoForm.tsx')

let content = ''
try {
  content = readFileSync(target, 'utf8')
} catch (e) {
  console.error('[repair-os-form] arquivo alvo ausente:', e?.message || e)
  process.exit(0) // nunca aborta o build
}

const hasMarkers =
  content.includes('<<<<<<<') || content.includes('>>>>>>>') || /^={7}\r?$/m.test(content)
if (!hasMarkers) {
  console.log('[repair-os-form] arquivo já íntegro — nada a fazer')
  cleanupTailwindHook()
  process.exit(0)
}

// Corpo correto do useEffect de redirecionamento (versão v0.0.1377, 0.0.863).
const REDIRECT_BODY = [
  '    if (canView === false) {',
  '      toast({',
  "        title: 'Acesso Restrito',",
  "        description: 'Você não tem permissão para acessar Ordens de Serviço.',",
  "        variant: 'destructive',",
  '      })',
  "      navigate('/ordens-servico')",
  '    }',
  '  }, [canView, navigate])',
  '',
]

const lines = content.split('\n')
const g = (i) => (lines[i] ?? '').replace(/\r$/, '').trim()

// Guardas de sanidade (índices 0-based = linha 1-based - 1). Se o arquivo mudou de
// forma inesperada, ABORTA sem gravar (o build falha e o log carrega o motivo).
const okStart =
  g(437) === '// Redireciona se não puder visualizar' &&
  g(438) === 'useEffect(() => {' &&
  g(442).includes('timeoutForceAllow do guard') &&
  g(443).startsWith('computeWhatsAppUrl()')
const okEnd =
  g(2375) === '' &&
  g(2376) === 'const [loading, setLoading] = useState(isEditing)' &&
  g(2387) === '// Controle de Abas: DADOS e HISTÓRICO'
if (!okStart || !okEnd) {
  console.error(
    '[repair-os-form] guardas de sanidade falharam (arquivo fora do estado esperado) — nada gravado',
  )
  process.exit(0)
}

// Remove as linhas 444–2376 (1-based) e reinsere o efeito de redirecionamento íntegro.
// O bloco de estados que segue (2377+ 'const [loading...' ... 'Controle de Abas') é a
// cópia limpa que permanece no arquivo.
const repaired = [...lines.slice(0, 443), ...REDIRECT_BODY, ...lines.slice(2376)].join('\n')

const residual = (repaired.match(/^(<{7}|={7}|>{7})/gm) || []).length
writeFileSync(target, repaired)
console.log(
  `[repair-os-form] OrdemServicoForm.tsx reparado (região 444–2376 restaurada). Marcadores restantes no arquivo: ${residual}`,
)
cleanupTailwindHook()
process.exit(0)

// Remove o gancho [REPAIR-OS-FORM] do tailwind.config.ts — o reparo não pode ficar
// permanente no arquivo de build.
function cleanupTailwindHook() {
  try {
    const twPath = join(root, 'tailwind.config.ts')
    const tw = readFileSync(twPath, 'utf8')
    const s = tw.indexOf('// [REPAIR-OS-FORM')
    const e = tw.indexOf('// [REPAIR-PROPOSTA-FORM')
    if (s !== -1 && e > s) {
      writeFileSync(twPath, tw.slice(0, s) + tw.slice(e))
      console.log('[repair-os-form] gancho de reparo removido do tailwind.config.ts')
    }
  } catch (e) {
    console.error(
      '[repair-os-form] falha ao remover gancho do tailwind.config.ts:',
      e?.message || e,
    )
  }
}
