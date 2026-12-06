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

export const COLORS = [
  '#257de0', '#f47230', '#00a888', '#d28e05', '#e24d8b', '#0a9c23',
  '#7a5ce6', '#d64545', '#0e96b5', '#8a6a4a', '#6b7a8c', '#a23fb5',
]

export const ICONS = [
  '💼', '😴', '🍽️', '🏃', '🎮', '🚌', '📚', '💻', '🧹', '🛒', '🚿', '👥',
  '📱', '🎬', '🎵', '☕', '🧘', '✍️', '🚶', '🏠', '💊', '🎨', '🧠', '❤️',
]

export function newId(): string {
  return crypto.randomUUID()
}
