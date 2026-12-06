import { create } from 'zustand'

/** Как выглядят ручки, за которые тянут границы записей. */
export const HANDLE_STYLES = [
  { id: 'bar', label: 'Белая черта', group: 'edge' },
  { id: 'dot', label: 'Кружок', group: 'edge' },
  { id: 'tab-in', label: 'Язычок внутри, белый', group: 'inside' },
  { id: 'tab-in-color', label: 'Язычок внутри, цветной', group: 'inside' },
  { id: 'tab-out', label: 'Язычок наружу, цветной', group: 'outside' },
  { id: 'arrow-out', label: 'Стрелка наружу', group: 'inside' },
  { id: 'arrow-in', label: 'Стрелка внутрь', group: 'inside' },
  { id: 'arrows', label: 'Двойная стрелка', group: 'inside' },
  { id: 'rail-pill', label: 'Скобка сбоку, пилюли', group: 'rail' },
  { id: 'rail-dot', label: 'Скобка сбоку, кружки', group: 'rail' },
] as const

export type HandleStyle = (typeof HANDLE_STYLES)[number]['id']

export interface Prefs {
  handleStyle: HandleStyle
  /** Где стоят ручки (для скобки не важно). */
  handlePos: 'sides' | 'center'
  /** Показывать ручки у всех записей или только у выбранной тапом. */
  handleShow: 'always' | 'selected'
}

const KEY = 'tt-prefs'
const DEFAULTS: Prefs = { handleStyle: 'bar', handlePos: 'sides', handleShow: 'always' }

function load(): Prefs {
  try {
    const saved = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as Prefs
    return HANDLE_STYLES.some((s) => s.id === saved.handleStyle) ? saved : DEFAULTS
  } catch {
    return DEFAULTS
  }
}

export const usePrefs = create<Prefs & { set(p: Partial<Prefs>): void }>((set, get) => ({
  ...load(),
  set(p) {
    set(p)
    const { handleStyle, handlePos, handleShow } = get()
    try {
      localStorage.setItem(KEY, JSON.stringify({ handleStyle, handlePos, handleShow }))
    } catch {
      // хранилище недоступно — настройка проживёт до перезагрузки
    }
  },
}))
