import type { Rec } from './types'
import { endOf, recordsIn } from './logic'
import { addDays, startOfDay } from './time'

export interface DayStat {
  day: number
  /** activityId → мс. */
  byActivity: Map<string, number>
  total: number
}

/** Разбивка по дням для count дней, заканчивая днём lastDay включительно. */
export function dayStats(records: Rec[], lastDay: number, count: number, now: number): DayStat[] {
  const days: DayStat[] = []
  for (let i = count - 1; i >= 0; i--) {
    const day = addDays(lastDay, -i)
    const next = addDays(day, 1)
    const byActivity = new Map<string, number>()
    let total = 0
    for (const r of recordsIn(records, day, next, now)) {
      const ms = Math.min(endOf(r, now), next) - Math.max(r.start, day)
      if (ms <= 0) continue
      byActivity.set(r.activityId, (byActivity.get(r.activityId) ?? 0) + ms)
      total += ms
    }
    days.push({ day, byActivity, total })
  }
  return days
}

/**
 * На сколько дней делить при подсчёте среднего: дни периода, которые уже наступили
 * и которые не раньше самой первой записи. Минимум один.
 */
export function countedDays(records: Rec[], days: DayStat[], now: number): number {
  if (records.length === 0) return 1
  const first = startOfDay(records[0].start)
  const today = startOfDay(now)
  return Math.max(1, days.filter((d) => d.day >= first && d.day <= today).length)
}

export function sumByActivity(days: DayStat[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const d of days) {
    for (const [id, ms] of d.byActivity) out.set(id, (out.get(id) ?? 0) + ms)
  }
  return out
}
