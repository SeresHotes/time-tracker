import { useRef, useState } from 'react'
import { ActivityEditor } from '../components/ActivityEditor'
import { FitText } from '../components/FitText'
import { useNow } from '../hooks'
import { activeOf } from '../model/logic'
import { fmtDay, fmtTime, fmtTimer, startOfDay } from '../model/time'
import { inkOn, type Activity } from '../model/types'
import { activityOf, useStore } from '../store'

const LONG_PRESS = 300

interface Drag {
  id: string
  /** Где сейчас палец. */
  x: number
  y: number
  /** Смещение пальца от левого верхнего угла плитки. */
  dx: number
  dy: number
  size: number
}

export function Home() {
  const { activities, records, toggle, reorderActivities } = useStore()
  const now = useNow(1000)
  const [editing, setEditing] = useState<Activity | 'new' | null>(null)
  /** Режим перемещения: плитки перетаскиваются, нажатия ничего не переключают. */
  const [moveMode, setMoveMode] = useState(false)
  /** Порядок плиток, пока идёт перетаскивание. */
  const [order, setOrder] = useState<string[] | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const press = useRef<{ timer: number; fired: boolean } | null>(null)
  const grid = useRef<HTMLDivElement>(null)

  const active = activeOf(records)
  const current = active && activityOf(activities, active.activityId)
  const visible = activities.filter((a) => !a.archived)
  const tiles = order ? order.map((id) => visible.find((a) => a.id === id)!).filter(Boolean) : visible

  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer)
    press.current = null
  }

  // Обычный режим: короткое нажатие переключает занятие, долгое открывает его настройки.
  const tapHandlers = (a: Activity) => ({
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
      cancelPress()
      if (p && !p.fired) toggle(a.id)
    },
    onPointerLeave: cancelPress,
    onPointerCancel: cancelPress,
  })

  // Режим перемещения: плитка едет за пальцем и встаёт на место той, над которой оказалась.
  const dragHandlers = (a: Activity) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      const rect = e.currentTarget.getBoundingClientRect()
      e.currentTarget.setPointerCapture(e.pointerId)
      navigator.vibrate?.(10)
      setOrder(visible.map((v) => v.id))
      setDrag({ id: a.id, x: e.clientX, y: e.clientY, dx: e.clientX - rect.left, dy: e.clientY - rect.top, size: rect.width })
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!drag || !order) return
      setDrag({ ...drag, x: e.clientX, y: e.clientY })
      for (const el of grid.current!.querySelectorAll<HTMLElement>('[data-id]')) {
        const id = el.dataset.id!
        const r = el.getBoundingClientRect()
        if (id === drag.id || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) continue
        const next = order.filter((x) => x !== drag.id)
        next.splice(order.indexOf(id), 0, drag.id)
        setOrder(next)
        break
      }
    },
    onPointerUp: () => {
      if (order) reorderActivities(order)
      setDrag(null)
      setOrder(null)
    },
    onPointerCancel: () => {
      setDrag(null)
      setOrder(null)
    },
  })

  const dragged = drag && visible.find((a) => a.id === drag.id)

  const tileBody = (a: Activity) => (
    <>
      <span className="tile-icon">{a.icon}</span>
      <FitText className="tile-name" text={a.name} max={13.5} />
      {active?.activityId === a.id && <span className="tile-timer">{fmtTimer(now - active.start)}</span>}
    </>
  )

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
          <div className="now-idle">Ничего не идёт</div>
        )}
      </div>

      <div className="tiles-head">
        <button className={'btn small' + (moveMode ? ' primary' : '')} onClick={() => setMoveMode(!moveMode)}>
          {moveMode ? 'Готово' : 'Переместить занятия'}
        </button>
      </div>
      <div className={'tiles' + (moveMode ? ' moving' : '')} ref={grid}>
        {tiles.map((a) => (
          <button
            key={a.id}
            data-id={a.id}
            className={'tile' + (active?.activityId === a.id ? ' on' : '') + (drag?.id === a.id ? ' ghost' : '')}
            style={{ background: a.color, color: inkOn(a.color) }}
            onContextMenu={(e) => e.preventDefault()}
            {...(moveMode ? dragHandlers(a) : tapHandlers(a))}
          >
            {tileBody(a)}
          </button>
        ))}
        {!moveMode && (
          <button className="tile add" onClick={() => setEditing('new')}>
            <span className="tile-icon">＋</span>
            <span className="tile-name">Добавить</span>
          </button>
        )}
      </div>
      {drag && dragged && (
        <div
          className="tile floating"
          style={{ background: dragged.color, color: inkOn(dragged.color), width: drag.size, left: drag.x - drag.dx, top: drag.y - drag.dy }}
        >
          {tileBody(dragged)}
        </div>
      )}

      {editing && <ActivityEditor activity={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
