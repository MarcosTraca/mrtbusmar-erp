/**
 * Quebra de texto para o gerador de PDF (simplePdfEngine), que não recorta texto por coluna.
 * Usa larguras aproximadas da Helvetica (conservadoras, para nunca ultrapassar a célula).
 */

function charWidthEm(ch: string): number {
  if (ch === ' ') return 0.278
  if (ch === '—') return 1
  if ("il.,:;'|!I".includes(ch)) return 0.278
  if ('fjtr()-/'.includes(ch)) return 0.333
  if ('mwMW'.includes(ch)) return 0.9
  if (/[0-9]/.test(ch)) return 0.556
  if (/[a-z]/.test(ch)) return 0.556
  if (/[A-Z]/.test(ch)) return 0.72
  return 0.7
}

/** Largura estimada (em pt) de um texto na fonte e tamanho informados. */
export function measurePdfText(text: string, fontSize: number, bold = false): number {
  let em = 0
  for (const ch of text) em += charWidthEm(ch)
  return em * fontSize * (bold ? 1.08 : 1)
}

/**
 * Quebra o texto em linhas que cabem em maxWidth. Palavras maiores que a
 * largura são fracionadas por caractere. Sempre retorna ao menos uma linha.
 * Se maxLines for informado, as linhas excedentes são descartadas e a última
 * recebe reticências, cabendo na largura.
 */
export function wrapPdfText(
  text: string,
  maxWidth: number,
  fontSize: number,
  bold = false,
  maxLines?: number,
): string[] {
  const clean = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) return ['-']

  const fits = (s: string) => measurePdfText(s, fontSize, bold) <= maxWidth
  const lines: string[] = []
  let current = ''

  const pushWord = (word: string) => {
    if (!current) {
      if (fits(word)) {
        current = word
        return
      }
      // Palavra maior que a coluna: fraciona por caractere
      let piece = ''
      for (const ch of word) {
        if (fits(piece + ch) || !piece) {
          piece += ch
        } else {
          lines.push(piece)
          piece = ch
        }
      }
      current = piece
      return
    }
    const candidate = `${current} ${word}`
    if (fits(candidate)) {
      current = candidate
    } else {
      lines.push(current)
      current = ''
      pushWord(word)
    }
  }

  clean.split(' ').forEach(pushWord)
  if (current) lines.push(current)

  if (maxLines && lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    let last = kept[maxLines - 1]
    while (last.length > 0 && !fits(`${last}…`)) last = last.slice(0, -1)
    kept[maxLines - 1] = `${last.trimEnd()}…`
    return kept
  }
  return lines
}
