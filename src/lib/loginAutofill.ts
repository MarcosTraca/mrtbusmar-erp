/**
 * CAMPOS DE LOGIN SEMPRE EM BRANCO (0.0.1226)
 *
 * O relato do usuário: ao abrir o app pelo host/domínio, a tela de login vinha
 * com o campo de e-mail PREENCHIDO com o nome/e-mail de um colaborador (a senha
 * também pode chegar preenchida pelo gerenciador). A tela de login inicia os
 * estados React com '' — nenhum código da aplicação repõe valor —, então o
 * preenchimento vem do AUTOFILL do navegador, que escreve direto no DOM por
 * trás do React controlado (o estado continua vazio, mas o campo exibe a
 * credencial/perfil salvo na máquina). Isso acontece em páginas públicas de
 * login mesmo sem nenhum "lembrar-me" no app: o Chrome/Firefox aplicam as
 * credenciais salvas do site no primeiro input de e-mail/username da página.
 *
 * Solução em duas frentes:
 * 1. autoComplete="username" no e-mail de login (e "current-password" na senha),
 *    os tokens corretos para credenciais — evita que o navegador trate o campo
 *    como "dados de contato/perfil" e pré-preencha com o nome do colaborador;
 * 2. Limpeza do VALOR NO DOM logo após a montagem (o estado React já está em
 *    branco). As passadas param assim que o usuário INTERAGIR com a página —
 *    quem escolher uma credencial no dropdown do gerenciador depois disso
 *    mantém o valor. Só o preenchimento automático silencioso (sem interação)
 *    é esvaziado.
 *
 * Não mexe no fluxo de login/logout: só zera o value do DOM enquanto o usuário
 * não digitou nada (nunca apaga o que o usuário digitou ou escolheu).
 */

// Passadas de limpeza (ms após a montagem). O autofill do Chrome costuma
// acontecer no commit do frame; o do gerenciador de senhas pode ser tardio.
const SWEEP_DELAYS_MS = [0, 150, 600, 1500, 3000]

export function clearLoginAutofill(fields: Array<HTMLInputElement | null>): () => void {
  const timers: number[] = []
  let userInteracted = false

  const markInteraction = () => {
    userInteracted = true
  }
  const opts = { capture: true, passive: true } as AddEventListenerOptions
  window.addEventListener('keydown', markInteraction, opts)
  window.addEventListener('pointerdown', markInteraction, opts)
  window.addEventListener('touchstart', markInteraction, opts)

  const sweep = () => {
    if (userInteracted) return
    for (const el of fields) {
      if (!el) continue
      try {
        // Só limpa enquanto o usuário não interagiu: neste ponto o valor no DOM
        // só pode ter vindo do autofill silencioso do navegador (o estado
        // controlado React começa em '').
        if (el.value !== '') {
          el.value = ''
        }
      } catch {
        /* intentionally ignored */
      }
    }
  }

  for (const delay of SWEEP_DELAYS_MS) {
    if (delay === 0) {
      sweep()
    } else {
      timers.push(window.setTimeout(sweep, delay))
    }
  }

  return () => {
    for (const t of timers) window.clearTimeout(t)
    window.removeEventListener('keydown', markInteraction, opts)
    window.removeEventListener('pointerdown', markInteraction, opts)
    window.removeEventListener('touchstart', markInteraction, opts)
  }
}
