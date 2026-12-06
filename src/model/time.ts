export const MIN = 60_000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR
/** Шаг сетки расписания. */
export const CELL = 30 * MIN
/** Шаг при перетаскивании границы. */
export const STEP = 5 * MIN

function tzOffset(t: number): number {
  return new Date(t).getTimezoneOffset() * MIN
}

/** Округление вниз до шага по местному времени. */
export function floorTo(t: number, step: number): number {
  const off = tzOffset(t)
  return Math.floor((t - off) / step) * step + off
}

export function roundTo(t: number, step: number): number {
  const off = tzOffset(t)
  return Math.round((t - off) / step) * step + off
}

export function startOfDay(t: number): number {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** Начало дня, отстоящего на n календарных дней (учитывает перевод часов). */
export function addDays(dayStart: number, n: number): number {
  const d = new Date(dayStart)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime()
}

const pad = (n: number) => String(n).padStart(2, '0')

export function fmtTime(t: number): string {
  const d = new Date(t)
  return `${d.getHours()}:${pad(d.getMinutes())}`
}

/** Длительность: «1ч 30м», «45м». */
export function fmtDur(ms: number): string {
  const m = Math.max(0, Math.round(ms / MIN))
  const h = Math.floor(m / 60)
  if (h === 0) return `${m}м`
  return m % 60 === 0 ? `${h}ч` : `${h}ч ${m % 60}м`
}

/** Таймер: «1:02:03» или «2:03». */
export function fmtTimer(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`
}

const dateFull = new Intl.DateTimeFormat('ru', { weekday: 'short', day: 'numeric', month: 'long' })
const dateFullYear = new Intl.DateTimeFormat('ru', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
const dateShort = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short' })
const weekday = new Intl.DateTimeFormat('ru', { weekday: 'short' })

/** «сб, 5 декабря»; год добавляется, если он не текущий. */
export function fmtDate(t: number, now = Date.now()): string {
  const sameYear = new Date(t).getFullYear() === new Date(now).getFullYear()
  return (sameYear ? dateFull : dateFullYear).format(t)
}

/** «Сегодня», «Вчера» или дата. */
export function fmtDay(t: number, now = Date.now()): string {
  const today = startOfDay(now)
  const day = startOfDay(t)
  if (day === today) return 'Сегодня'
  if (day === addDays(today, -1)) return 'Вчера'
  return fmtDate(t, now)
}

export function fmtDateShort(t: number): string {
  return dateShort.format(t)
}

export function fmtWeekday(t: number): string {
  return weekday.format(t)
}

/** Значение для <input type="date">. */
export function toDateInput(t: number): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromDateInput(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m) return null
  return new Date(+m[1], +m[2] - 1, +m[3]).getTime()
}
