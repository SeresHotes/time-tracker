import { useRef, useState } from 'react'
import { FitText } from '../components/FitText'
import { ActivityEditor } from '../components/ActivityEditor'
import { useNow } from '../hooks'
import { activeOf } from '../model/logic'
import { fmtDay, fmtTime, fmtTimer, startOfDay } from '../model/time'
import { inkOn, type Activity } from '../model/types'
import { activityOf, useStore } from '../store'

const LONG_PRESS = 300

export function Home() {
  const { activities, records, toggle } = useStore()
  const now = useNow(1000)
  const [editing, setEditing] = useState<Activity | 'new' | null>(null)
  /** Режим правки: нажатие на занятие открывает его настройки. */
  const [editMode, setEditMode] = useState(false)
  const press = useRef<{ timer: number; fired: boolean } | null>(null)

  const active = activeOf(records)
  const current = active && activityOf(activities, active.activityId)

  // Короткое нажатие переключает занятие, долгое — открывает его настройки.
  const handlers = (a: Activity) => ({
    onPointerDown: () => {
      const p = { fired: false, timer: 0 }
      p.timer = window.setTimeout(() => {
        p.fired = true
        navigator.vibrate?.(10)
        setEditing(a)
      }, LONG_PRESS)
      press.current = p
    },
    onPointerUp: () => {
      const p = press.current
      press.current = null
      if (!p) return
      clearTimeout(p.timer)
      if (p.fired) return
      if (editMode) setEditing(a)
      else toggle(a.id)
    },
    onPointerLeave: () => {
      if (press.current) clearTimeout(press.current.timer)
      press.current = null
    },
    onPointerCancel: () => {
      if (press.current) clearTimeout(press.current.timer)
      press.current = null
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })

  return (
    <div className="home">
      <div className="now-card" style={current ? { background: current.color, color: inkOn(current.color) } : undefined}>
        {active && current ? (
          <>
            <div className="now-icon">{current.icon}</div>
            <div className="now-text">
              <div className="now-name">{current.name}</div>
              <div className="now-since">
                с {fmtTime(active.start)}
                {startOfDay(active.start) !== startOfDay(now) && `, ${fmtDay(active.start, now).toLowerCase()}`}
              </div>
            </div>
            <div className="now-timer">{fmtTimer(now - active.start)}</div>
          </>
        ) : (
          <div className="now-idle">Ничего не идёт. Нажми на занятие, чтобы начать.</div>
        )}
      </div>

      <div className="tiles-head">
        <button className={'btn small' + (editMode ? ' primary' : '')} onClick={() => setEditMode(!editMode)}>
          {editMode ? 'Готово' : 'Изменить занятия'}
        </button>
      </div>
      <div className={'tiles' + (editMode ? ' editing' : '')}>
        {activities
          .filter((a) => !a.archived)
          .map((a) => {
            const on = active?.activityId === a.id
            return (
              <button key={a.id} className={'tile' + (on ? ' on' : '')} style={{ background: a.color, color: inkOn(a.color) }} {...handlers(a)}>
                <span className="tile-icon">{a.icon}</span>
                <FitText className="tile-name" text={a.name} max={13.5} />
                {on && <span className="tile-timer">{fmtTimer(now - active.start)}</span>}
              </button>
            )
          })}
        <button className="tile add" onClick={() => setEditing('new')}>
          <span className="tile-icon">＋</span>
          <span className="tile-name">Добавить</span>
        </button>
      </div>
      <p className="hint">
        {editMode
          ? 'Нажми на занятие, чтобы изменить его название, иконку или цвет.'
          : 'Нажатие переключает занятие, повторное — останавливает. Чтобы настроить занятие, удержи его или нажми «Изменить занятия».'}
      </p>

      {editing && <ActivityEditor activity={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
