export interface Activity {
  id: string
  name: string
  /** Эмодзи. */
  icon: string
  color: string
  order: number
  /** Скрыта с главного экрана, но её записи остаются в истории. */
  archived: boolean
}

export interface Rec {
  id: string
  activityId: string
  /** Начало, мс от эпохи. */
  start: number
  /** Конец, мс от эпохи. null — запись идёт прямо сейчас. */
  end: number | null
}

// Палитра как во FreeMoney: тона Tailwind по кругу спектра и нейтральный серый, по 4 оттенка (300–600).
const HUES = [
  ['#fca5a5', '#f87171', '#ef4444', '#dc2626'], // red
  ['#fdba74', '#fb923c', '#f97316', '#ea580c'], // orange
  ['#fcd34d', '#fbbf24', '#f59e0b', '#d97706'], // amber
  ['#fde047', '#facc15', '#eab308', '#ca8a04'], // yellow
  ['#bef264', '#a3e635', '#84cc16', '#65a30d'], // lime
  ['#86efac', '#4ade80', '#22c55e', '#16a34a'], // green
  ['#6ee7b7', '#34d399', '#10b981', '#059669'], // emerald
  ['#5eead4', '#2dd4bf', '#14b8a6', '#0d9488'], // teal
  ['#67e8f9', '#22d3ee', '#06b6d4', '#0891b2'], // cyan
  ['#7dd3fc', '#38bdf8', '#0ea5e9', '#0284c7'], // sky
  ['#93c5fd', '#60a5fa', '#3b82f6', '#2563eb'], // blue
  ['#a5b4fc', '#818cf8', '#6366f1', '#4f46e5'], // indigo
  ['#c4b5fd', '#a78bfa', '#8b5cf6', '#7c3aed'], // violet
  ['#d8b4fe', '#c084fc', '#a855f7', '#9333ea'], // purple
  ['#f0abfc', '#e879f9', '#d946ef', '#c026d3'], // fuchsia
  ['#f9a8d4', '#f472b6', '#ec4899', '#db2777'], // pink
  ['#fda4af', '#fb7185', '#f43f5e', '#e11d48'], // rose
  ['#cbd5e1', '#94a3b8', '#64748b', '#475569'], // slate
]
/** В сетке 9 колонок: каждый оттенок занимает две строки, получается радуга от светлых к тёмным. */
export const PALETTE_COLUMNS = 9
export const COLORS = [0, 1, 2, 3].flatMap((shade) => HUES.map((h) => h[shade]))
/** Насыщенные тона — из них берётся цвет для нового занятия. */
export const MAIN_COLORS = HUES.map((h) => h[3])

/** Цвет текста, читаемый на фоне color: белый на тёмных тонах, тёмный на светлых. */
export function inkOn(color: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color)
  if (!m) return '#fff'
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h, 16))
  return (r * 299 + g * 587 + b * 114) / 1000 > 165 ? '#16181d' : '#fff'
}

export const ICONS = [
  '💼', '😴', '🍽️', '🏃', '🎮', '🚌', '📚', '💻', '🧹', '🛒', '🚿', '👥',
  '📱', '🎬', '🎵', '☕', '🧘', '✍️', '🚶', '🏠', '💊', '🎨', '🧠', '❤️',
]

export function newId(): string {
  return crypto.randomUUID()
}
