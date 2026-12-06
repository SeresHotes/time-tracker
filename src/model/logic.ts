// Чистые правила работы с записями. Везде записи отсортированы по началу
// и не пересекаются; незавершённой (end === null) может быть только последняя.
import type { Rec } from './types'
import { CELL, MIN, STEP, floorTo, roundTo } from './time'

/** Записи короче этого при остановке выбрасываются как случайные нажатия. */
const MIN_KEEP = 15_000

export function endOf(r: Rec, now: number): number {
  return r.end ?? now
}

export function activeOf(records: Rec[]): Rec | undefined {
  const last = records[records.length - 1]
  return last && last.end === null ? last : undefined
}

/** Индекс первой записи с началом > t. */
export function indexAfter(records: Rec[], t: number): number {
  let lo = 0
  let hi = records.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (records[mid].start > t) hi = mid
    else lo = mid + 1
  }
  return lo
}

/** Записи, пересекающие интервал [from, to). */
export function recordsIn(records: Rec[], from: number, to: number, now: number): Rec[] {
  const out: Rec[] = []
  let i = Math.max(0, indexAfter(records, from) - 1)
  for (; i < records.length && records[i].start < to; i++) {
    if (endOf(records[i], now) > from) out.push(records[i])
  }
  return out
}

export interface Gap {
  /** -Infinity, если раньше записей нет. */
  start: number
  /** Infinity, если позже записей нет. */
  end: number
}

/** Свободный промежуток вокруг момента t; null, если t внутри записи. */
export function findGap(records: Rec[], t: number, now: number, ignoreId?: string): Gap | null {
  const list = ignoreId ? records.filter((r) => r.id !== ignoreId) : records
  const i = indexAfter(list, t)
  const prev = list[i - 1]
  const next = list[i]
  if (prev && endOf(prev, now) > t) return null
  return { start: prev ? endOf(prev, now) : -Infinity, end: next ? next.start : Infinity }
}

export interface Range {
  start: number
  /** null — запись становится текущей активной. */
  end: number | null
}

/**
 * Диапазон новой записи при нажатии в момент anchor и протяжке до cursor.
 * Захватывает целые получасовые ячейки, но обрезается о соседние записи и о «сейчас».
 * Если дотянули до «сейчас» и позже ничего нет — запись становится активной.
 */
export function createRange(records: Rec[], anchor: number, cursor: number, now: number): Range | null {
  const a = Math.min(anchor, now - 1)
  const c = Math.min(cursor, now - 1)
  const gap = findGap(records, a, now)
  if (!gap) return null
  const start = Math.max(floorTo(Math.min(a, c), CELL), gap.start)
  const cellEnd = floorTo(Math.max(a, c), CELL) + CELL
  if (cellEnd >= now && gap.end === Infinity) {
    return now - start < MIN ? null : { start, end: null }
  }
  const end = Math.min(cellEnd, gap.end, now)
  return end - start < MIN ? null : { start, end }
}

/** Ближайшая точка: сетка 5 минут или один из «магнитов» (края соседей, «сейчас»). */
export function snap(raw: number, magnets: number[]): number {
  let best = roundTo(raw, STEP)
  for (const m of magnets) {
    if (Math.abs(raw - m) <= Math.abs(raw - best)) best = m
  }
  return best
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

export interface EdgeResult {
  rec: Rec
  /** Сосед, если его пришлось подвинуть. */
  neighbor?: Rec
  /** Момент, в котором оказалась граница. */
  at: number
}

/**
 * Перетаскивание начала записи. prev — предыдущая запись в исходном (до жеста) виде:
 * если граница заходит на неё, она сжимается, но не короче 5 минут.
 */
export function dragStart(rec: Rec, prev: Rec | undefined, raw: number, now: number): EdgeResult {
  const end = endOf(rec, now)
  const hi = end - Math.min(STEP, end - rec.start)
  const lo = prev ? prev.start + Math.min(STEP, prev.end! - prev.start) : -Infinity
  const at = clamp(snap(raw, prev ? [prev.end!] : []), lo, hi)
  return {
    rec: { ...rec, start: at },
    neighbor: prev && at < prev.end! ? { ...prev, end: at } : undefined,
    at,
  }
}

/**
 * Перетаскивание конца записи. next — следующая запись в исходном виде.
 * Если позже записей нет и границу довели до «сейчас», запись становится активной;
 * если активную запись потянули назад — она завершается.
 */
export function dragEnd(rec: Rec, next: Rec | undefined, raw: number, now: number): EdgeResult {
  const end = endOf(rec, now)
  const lo = rec.start + Math.min(STEP, end - rec.start)
  let hi = now
  if (next) {
    const nextEnd = endOf(next, now)
    hi = nextEnd - Math.min(STEP, nextEnd - next.start)
  }
  const at = clamp(snap(Math.min(raw, now), next ? [next.start] : [now]), lo, hi)
  return {
    rec: { ...rec, end: !next && at >= now ? null : at },
    neighbor: next && at > next.start ? { ...next, start: at } : undefined,
    at,
  }
}

export interface Change {
  put: Rec[]
  remove: string[]
}

/** Нажатие на кнопку занятия: переключение, либо остановка, если оно уже идёт. */
export function switchTo(records: Rec[], activityId: string, now: number, newId: () => string): Change {
  const change: Change = { put: [], remove: [] }
  const active = activeOf(records)
  if (active) {
    if (now - active.start < MIN_KEEP) change.remove.push(active.id)
    else change.put.push({ ...active, end: now })
    if (active.activityId === activityId) return change
  }
  change.put.push({ id: newId(), activityId, start: now, end: null })
  return change
}

/**
 * Сдвиг начала или конца на delta из диалога записи. Соседей не двигает —
 * упирается в них, в «сейчас» и в минимальную длину в минуту.
 */
export function nudge(records: Rec[], rec: Range & { id?: string }, edge: 'start' | 'end', delta: number, now: number): Range {
  const end = rec.end ?? now
  const gap = findGap(records, rec.start, now, rec.id) ?? { start: -Infinity, end: Infinity }
  if (edge === 'start') {
    return { start: clamp(rec.start + delta, gap.start, end - MIN), end: rec.end }
  }
  return { start: rec.start, end: clamp(end + delta, rec.start + MIN, Math.min(gap.end, now)) }
}
