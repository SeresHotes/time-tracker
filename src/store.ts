import Dexie, { type Table } from 'dexie'
import { create } from 'zustand'
import { switchTo, type Change } from './model/logic'
import { nearestColor, newId, type Activity, type Rec } from './model/types'

class DB extends Dexie {
  activities!: Table<Activity, string>
  records!: Table<Rec, string>
  constructor() {
    super('time-tracker')
    this.version(1).stores({ activities: 'id', records: 'id, start' })
  }
}

const db = new DB()

const DEFAULTS: Array<[string, string, string]> = [
  ['Работа', '💼', '#2563eb'],
  ['Сон', '😴', '#9333ea'],
  ['Еда', '🍽️', '#ea580c'],
  ['Спорт', '🏃', '#16a34a'],
  ['Отдых', '🎮', '#db2777'],
  ['Дорога', '🚌', '#d97706'],
]

export interface Backup {
  version: 1
  exportedAt: string
  activities: Activity[]
  records: Rec[]
}

interface State {
  ready: boolean
  activities: Activity[]
  /** Отсортированы по началу, не пересекаются. */
  records: Rec[]
  init(): Promise<void>
  /** Нажатие на кнопку занятия. */
  toggle(activityId: string): void
  apply(change: Partial<Change>): void
  saveActivity(a: Activity): void
  /** Удаляет занятие; если у него есть записи — только прячет в архив. */
  removeActivity(id: string): void
  /** Новый порядок занятий на главном экране. */
  reorderActivities(ids: string[]): void
  exportData(): Backup
  importData(data: Backup): Promise<void>
}

const byStart = (a: Rec, b: Rec) => a.start - b.start
const byOrder = (a: Activity, b: Activity) => a.order - b.order
const fail = (e: unknown) => console.error('Не удалось сохранить данные', e)

export const useStore = create<State>((set, get) => ({
  ready: false,
  activities: [],
  records: [],

  async init() {
    let activities = await db.activities.toArray()
    const records = await db.records.orderBy('start').toArray()
    if (activities.length === 0 && records.length === 0) {
      activities = DEFAULTS.map(([name, icon, color], order) => ({ id: newId(), name, icon, color, order, archived: false }))
      await db.activities.bulkPut(activities)
    }
    // Цвета не из нынешней палитры (после её смены) заменяем ближайшими.
    const recolored = activities.filter((a) => nearestColor(a.color) !== a.color).map((a) => ({ ...a, color: nearestColor(a.color) }))
    if (recolored.length > 0) {
      activities = activities.map((a) => recolored.find((r) => r.id === a.id) ?? a)
      await db.activities.bulkPut(recolored)
    }
    set({ ready: true, activities: activities.sort(byOrder), records })
    // Просим браузер не вычищать хранилище при нехватке места.
    navigator.storage?.persist?.().catch(() => {})
  },

  toggle(activityId) {
    get().apply(switchTo(get().records, activityId, Date.now(), newId))
  },

  apply({ put = [], remove = [] }) {
    if (put.length === 0 && remove.length === 0) return
    const gone = new Set([...remove, ...put.map((r) => r.id)])
    set({ records: [...get().records.filter((r) => !gone.has(r.id)), ...put].sort(byStart) })
    db.transaction('rw', db.records, async () => {
      await db.records.bulkDelete(remove)
      await db.records.bulkPut(put)
    }).catch(fail)
  },

  saveActivity(a) {
    set({ activities: [...get().activities.filter((x) => x.id !== a.id), a].sort(byOrder) })
    db.activities.put(a).catch(fail)
  },

  removeActivity(id) {
    const a = get().activities.find((x) => x.id === id)
    if (!a) return
    if (get().records.some((r) => r.activityId === id)) {
      get().saveActivity({ ...a, archived: true })
    } else {
      set({ activities: get().activities.filter((x) => x.id !== id) })
      db.activities.delete(id).catch(fail)
    }
  },

  reorderActivities(ids) {
    const index = new Map(ids.map((id, i) => [id, i]))
    // Скрытые занятия уходят в конец, сохраняя свой порядок между собой.
    const activities = get().activities.map((a) => ({ ...a, order: index.get(a.id) ?? ids.length + a.order }))
    set({ activities: activities.sort(byOrder) })
    db.activities.bulkPut(activities).catch(fail)
  },

  exportData() {
    const { activities, records } = get()
    return { version: 1, exportedAt: new Date().toISOString(), activities, records }
  },

  async importData(data) {
    if (data?.version !== 1 || !Array.isArray(data.activities) || !Array.isArray(data.records)) {
      throw new Error('Это не файл резервной копии трекера')
    }
    const records = [...data.records].sort(byStart)
    const imported = data.activities.map((a) => ({ ...a, color: nearestColor(a.color) }))
    await db.transaction('rw', db.activities, db.records, async () => {
      await db.activities.clear()
      await db.records.clear()
      await db.activities.bulkPut(imported)
      await db.records.bulkPut(records)
    })
    set({ activities: imported.sort(byOrder), records })
  },
}))

/** Занятие по id; для удалённых — заглушка, чтобы история не ломалась. */
export function activityOf(activities: Activity[], id: string): Activity {
  return activities.find((a) => a.id === id) ?? { id, name: 'Удалено', icon: '❔', color: '#6b7a8c', order: 0, archived: true }
}
