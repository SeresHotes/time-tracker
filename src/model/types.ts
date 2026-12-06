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

// Палитра: 12 тонов по 5 оттенков (от светлого к тёмному) и серая шкала от белого до чёрного.
const HUES = [
  ['#fca5a5', '#f87171', '#ef4444', '#dc2626', '#b91c1c'], // красный
  ['#fdba74', '#fb923c', '#f97316', '#ea580c', '#c2410c'], // оранжевый
  ['#fcd34d', '#fbbf24', '#f59e0b', '#d97706', '#b45309'], // янтарный
  ['#bef264', '#a3e635', '#84cc16', '#65a30d', '#4d7c0f'], // лаймовый
  ['#86efac', '#4ade80', '#22c55e', '#16a34a', '#15803d'], // зелёный
  ['#5eead4', '#2dd4bf', '#14b8a6', '#0d9488', '#0f766e'], // бирюзовый
  ['#67e8f9', '#22d3ee', '#06b6d4', '#0891b2', '#0e7490'], // голубой
  ['#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8'], // синий
  ['#a5b4fc', '#818cf8', '#6366f1', '#4f46e5', '#4338ca'], // индиго
  ['#d8b4fe', '#c084fc', '#a855f7', '#9333ea', '#7e22ce'], // фиолетовый
  ['#f9a8d4', '#f472b6', '#ec4899', '#db2777', '#be185d'], // розовый
  ['#d6b99a', '#b08968', '#8d6e4f', '#6f5238', '#54402b'], // коричневый
]
/** В сетке столбец — тон, строка — оттенок. */
export const PALETTE_COLUMNS = HUES.length
export const HUE_COLORS = [0, 1, 2, 3, 4].flatMap((shade) => HUES.map((h) => h[shade]))
export const GRAY_COLORS = ['#ffffff', '#f3f4f6', '#e5e7eb', '#d1d5db', '#9ca3af', '#6b7280', '#4b5563', '#374151', '#27303f', '#1f2937', '#111827', '#000000']
export const COLORS = [...HUE_COLORS, ...GRAY_COLORS]
/** Насыщенные тона — из них берётся цвет для нового занятия. */
export const MAIN_COLORS = HUES.map((h) => h[3])

const rgb = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))

/** Ближайший цвет палитры — для занятий, созданных до её смены. */
export function nearestColor(color: string): string {
  if (COLORS.includes(color) || !/^#[0-9a-f]{6}$/i.test(color)) return COLORS.includes(color) ? color : MAIN_COLORS[7]
  const [r, g, b] = rgb(color)
  let best = COLORS[0]
  let bestD = Infinity
  for (const c of COLORS) {
    const [r2, g2, b2] = rgb(c)
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2
    if (d < bestD) {
      bestD = d
      best = c
    }
  }
  return best
}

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
