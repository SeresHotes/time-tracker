// Набор эмодзи и поиск по нему — перенесено из FreeMoney.

/** Группа эмодзи: items — пары [эмодзи, 'название|ключевые слова']. */
export interface EmojiGroup {
  name: string
  icon: string
  items: Array<[string, string]>
}

// Полный набор грузится отдельным куском, чтобы не утяжелять запуск приложения.
let dataPromise: Promise<EmojiGroup[]> | null = null
export function loadEmojiData(): Promise<EmojiGroup[]> {
  if (!dataPromise) {
    dataPromise = import('./emojiData.json')
      .then((m) => m.default as unknown as EmojiGroup[])
      .catch((e) => {
        dataPromise = null
        throw e
      })
  }
  return dataPromise
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').trim()
const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u

/**
 * Поиск по названиям и ключевым словам (рус + англ). Должны встретиться все слова запроса;
 * выше — совпадения с началом названия, затем с началом любого слова.
 */
export function searchEmoji(groups: EmojiGroup[], query: string, limit = 240): Array<{ emoji: string; label: string }> {
  const tokens = norm(query).split(/\s+/).filter(Boolean)
  if (!tokens.length) return []
  const scored: Array<{ emoji: string; label: string; score: number; order: number }> = []
  for (const g of groups) {
    for (const [emoji, text] of g.items) {
      const hay = norm(text)
      if (!tokens.every((t) => hay.includes(t))) continue
      const first = tokens[0]
      const score = hay.startsWith(first) ? 0 : ` ${hay.replace('|', ' ')}`.includes(` ${first}`) ? 1 : 2
      scored.push({ emoji, label: text.slice(0, text.indexOf('|')), score, order: scored.length })
    }
  }
  scored.sort((a, b) => a.score - b.score || a.order - b.order)
  return scored.slice(0, limit)
}

/** Эмодзи, набранный прямо в поле поиска с клавиатуры телефона, — тоже годная иконка. */
export function extractEmoji(query: string): string | null {
  const s = query.trim()
  if (!s || !EMOJI_RE.test(s)) return null
  const seg = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)][0]?.segment
  return seg && EMOJI_RE.test(seg) ? seg : null
}
