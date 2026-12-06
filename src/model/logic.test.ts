import { describe, expect, it } from 'vitest'
import { createRange, dragEnd, dragStart, nudge, switchTo } from './logic'
import { dayStats } from './stats'
import type { Rec } from './types'
import { MIN } from './time'

const at = (h: number, m = 0, day = 5) => new Date(2026, 11, day, h, m).getTime()
const rec = (id: string, start: number, end: number | null): Rec => ({ id, activityId: 'a', start, end })

describe('createRange', () => {
  it('заполняет свободный кусок получаса и целый получас (пример 2:54)', () => {
    const records = [rec('x', at(1), at(2, 54))]
    // нажали на 3:00–3:30, дотянули до 2:30–3:00
    expect(createRange(records, at(3, 10), at(2, 40), at(12))).toEqual({ start: at(2, 54), end: at(3, 30) })
  })

  it('тап по пустому получасу создаёт запись на весь получас', () => {
    expect(createRange([], at(3, 10), at(3, 10), at(12))).toEqual({ start: at(3), end: at(3, 30) })
  })

  it('упирается в следующую запись', () => {
    const records = [rec('x', at(4, 10), at(5))]
    expect(createRange(records, at(3, 10), at(4, 50), at(12))).toEqual({ start: at(3), end: at(4, 10) })
  })

  it('внутри существующей записи ничего не создаёт', () => {
    expect(createRange([rec('x', at(3), at(4))], at(3, 10), at(3, 10), at(12))).toBeNull()
  })

  it('получас с «сейчас» делает запись активной, если активной нет', () => {
    expect(createRange([], at(11, 40), at(11, 40), at(11, 50))).toEqual({ start: at(11, 30), end: null })
    expect(createRange([], at(10, 10), at(11, 45), at(11, 50))).toEqual({ start: at(10), end: null })
  })

  it('при идущей записи до «сейчас» дотянуть нельзя', () => {
    const records = [rec('x', at(11, 40), null)]
    expect(createRange(records, at(11, 45), at(11, 45), at(11, 50))).toBeNull()
    expect(createRange(records, at(11, 10), at(11, 45), at(11, 50))).toEqual({ start: at(11), end: at(11, 40) })
  })
})

describe('перетаскивание границ', () => {
  const a = rec('a', at(1), at(2))
  const b = rec('b', at(2), at(3))

  it('начало B вниз сжимает A', () => {
    const r = dragStart(b, a, at(1, 41), at(12))
    expect(r.rec.start).toBe(at(1, 40))
    expect(r.neighbor).toEqual({ ...a, end: at(1, 40) })
  })

  it('начало B вверх не трогает A', () => {
    const r = dragStart(b, a, at(2, 21), at(12))
    expect(r.rec.start).toBe(at(2, 20))
    expect(r.neighbor).toBeUndefined()
  })

  it('соседа нельзя сжать короче 5 минут, себя тоже', () => {
    expect(dragStart(b, a, at(0, 30), at(12)).rec.start).toBe(at(1, 5))
    expect(dragStart(b, a, at(5), at(12)).rec.start).toBe(at(2, 55))
  })

  it('прилипает к некруглому краю соседа', () => {
    const p = rec('p', at(1), at(1, 54))
    expect(dragStart(b, p, at(1, 53), at(12)).rec.start).toBe(at(1, 54))
  })

  it('конец A вверх сжимает B', () => {
    const r = dragEnd(a, b, at(2, 29), at(12))
    expect(r.rec.end).toBe(at(2, 30))
    expect(r.neighbor).toEqual({ ...b, start: at(2, 30) })
  })

  it('конец последней записи, доведённый до «сейчас», делает её активной', () => {
    expect(dragEnd(b, undefined, at(11, 59), at(11, 58)).rec.end).toBeNull()
  })

  it('конец активной записи, утянутый назад, завершает её', () => {
    const active = rec('c', at(10), null)
    expect(dragEnd(active, undefined, at(11, 21), at(12)).rec.end).toBe(at(11, 20))
  })
})

describe('switchTo', () => {
  const id = () => 'new'
  it('переключает занятие', () => {
    const c = switchTo([rec('x', at(1), null)], 'b', at(2), id)
    expect(c.put).toEqual([rec('x', at(1), at(2)), { id: 'new', activityId: 'b', start: at(2), end: null }])
  })
  it('повторное нажатие останавливает', () => {
    const c = switchTo([rec('x', at(1), null)], 'a', at(2), id)
    expect(c.put).toEqual([rec('x', at(1), at(2))])
  })
  it('случайное нажатие не оставляет записи', () => {
    const c = switchTo([rec('x', at(1), null)], 'b', at(1) + 3000, id)
    expect(c.remove).toEqual(['x'])
  })
})

describe('nudge', () => {
  it('упирается в соседей', () => {
    const records = [rec('a', at(1), at(2)), rec('b', at(2, 3), at(3)), rec('c', at(3, 2), at(4))]
    expect(nudge(records, records[1], 'start', -5 * MIN, at(12)).start).toBe(at(2))
    expect(nudge(records, records[1], 'end', 5 * MIN, at(12)).end).toBe(at(3, 2))
  })
})

describe('dayStats', () => {
  it('делит запись через полночь по дням', () => {
    const days = dayStats([rec('x', at(23, 0, 4), at(1, 30, 5))], at(0, 0, 5), 2, at(12))
    expect(days.map((d) => d.total / MIN)).toEqual([60, 90])
  })
})
