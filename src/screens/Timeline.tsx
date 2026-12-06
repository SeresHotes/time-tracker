import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { RecordDialog } from '../components/RecordDialog'
import { useNow } from '../hooks'
import { createRange, dragEnd, dragStart, endOf, recordsIn, type EdgeResult, type Range } from '../model/logic'
import { CELL, DAY, MIN, addDays, floorTo, fmtDate, fmtDay, fmtDur, fmtTime, fromDateInput, startOfDay, toDateInput } from '../model/time'
import { inkOn, newId, type Rec } from '../model/types'
import { HANDLE_STYLES, usePrefs } from '../prefs'
import { activityOf, useStore } from '../store'

/** Масштаб: получас — 48 пикселей. */
const PX_MS = 1.6 / MIN
/** Отступ над верхней ячейкой. */
const PAD = 12
/** Лента перерисовывается, когда прокрутка переходит в следующий кусок такой высоты. */
const CHUNK = 800
/** Сколько дней добавлять, когда долистали до конца загруженного. */
const MORE_DAYS = 30
const LONG_PRESS = 350
/** Дальше этого палец считается сдвинувшимся (пиксели). */
const SLOP = 10
/** У краёв экрана при перетаскивании лента прокручивается сама. */
const EDGE_ZONE = 70

/** Округление до физического пикселя экрана (у телефонов на один CSS-пиксель их больше одного). */
const snapPx = (v: number) => {
  const dpr = window.devicePixelRatio || 1
  return Math.round(v * dpr) / dpr
}

type Edge = 'start' | 'end'

interface Press {
  pointerId: number
  x: number
  y: number
  anchor: number
  timer: number
  creating: boolean
}

interface EdgeDrag {
  edge: Edge
  orig: Rec
  neighbor?: Rec
  /** Разница между временем границы и временем под пальцем в начале жеста. */
  offset: number
  startY: number
  moved: boolean
  result: EdgeResult
}

export function Timeline({ initialDay }: { initialDay: number | null }) {
  const { activities, records, apply } = useStore()
  const prefs = usePrefs()
  const handleGroup = HANDLE_STYLES.find((h) => h.id === prefs.handleStyle)!.group
  const now = useNow(15_000)
  /** Верх ленты — конец получаса, в котором находится «сейчас». */
  const topTime = floorTo(now, CELL) + CELL

  const scroller = useRef<HTMLDivElement>(null)
  const [days, setDays] = useState(MORE_DAYS)
  const [win, setWin] = useState(0)
  const [headDay, setHeadDay] = useState(() => startOfDay(now))
  const [atTop, setAtTop] = useState(true)
  const [jump, setJump] = useState<{ t: number } | null>(() => (initialDay === null ? null : { t: initialDay }))

  /** Заготовка новой записи: пока тянем и пока открыт диалог. */
  const [draft, setDraft] = useState<Range | null>(null)
  const [dialog, setDialog] = useState<'new' | { id: string } | null>(null)
  const [drag, setDrag] = useState<EdgeDrag | null>(null)
  /** Запись, выбранная тапом, — в режиме «ручки только у выбранной». */
  const [selected, setSelected] = useState<string | null>(null)

  const press = useRef<Press | null>(null)
  const dragRef = useRef<EdgeDrag | null>(null)
  const lastY = useRef(0)
  const lastScroll = useRef(0)
  const skipClick = useRef(0)
  const autoScroll = useRef(0)
  const recordsRef = useRef(records)
  recordsRef.current = records
  const topRef = useRef(topTime)

  const yOf = (t: number) => PAD + (topTime - t) * PX_MS
  const timeAtClientY = (clientY: number) => {
    const el = scroller.current!
    const y = clientY - el.getBoundingClientRect().top + el.scrollTop
    return topRef.current - (y - PAD) / PX_MS
  }

  // Когда наступает следующий получас, лента вырастает сверху — удерживаем то, на что смотрели.
  useLayoutEffect(() => {
    const el = scroller.current!
    const delta = (topTime - topRef.current) * PX_MS
    topRef.current = topTime
    if (delta !== 0 && el.scrollTop > 0) el.scrollTop += delta
  }, [topTime])

  // Переход к выбранной дате: её конец (полночь) оказывается у верха экрана.
  useLayoutEffect(() => {
    if (!jump) return
    const need = Math.ceil((topTime - jump.t) / DAY) + 2
    if (need > days) {
      setDays(need)
      return
    }
    const target = Math.min(addDays(jump.t, 1), topTime)
    scroller.current!.scrollTop = target >= topTime ? 0 : yOf(target) + 1
    setJump(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump, days])

  const onScroll = () => {
    const el = scroller.current!
    const st = el.scrollTop
    lastScroll.current = performance.now()
    setWin(Math.floor(st / CHUNK))
    setAtTop(st < 300)
    setHeadDay(startOfDay(Math.min(Date.now(), topRef.current - Math.max(0, st - PAD) / PX_MS - 1)))
    if (st + el.clientHeight > el.scrollHeight - 3000) setDays((d) => d + MORE_DAYS)
  }

  // Пока тянем новую запись, палец не должен прокручивать ленту.
  useEffect(() => {
    const el = scroller.current!
    const onTouchMove = (e: TouchEvent) => {
      if (press.current?.creating && e.cancelable) e.preventDefault()
    }
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => el.removeEventListener('touchmove', onTouchMove)
  }, [])

  useEffect(() => () => cancelAnimationFrame(autoScroll.current), [])

  /** Запускает автопрокрутку у краёв экрана; update вызывается на каждом шаге прокрутки. */
  const startAutoScroll = (update: () => void) => {
    const step = () => {
      const el = scroller.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const y = lastY.current
      let dy = 0
      if (y < rect.top + EDGE_ZONE) dy = -Math.ceil((rect.top + EDGE_ZONE - y) / 5)
      else if (y > rect.bottom - EDGE_ZONE) dy = Math.ceil((y - rect.bottom + EDGE_ZONE) / 5)
      if (dy !== 0) {
        const before = el.scrollTop
        el.scrollTop += Math.max(-20, Math.min(20, dy))
        if (el.scrollTop !== before) update()
      }
      autoScroll.current = requestAnimationFrame(step)
    }
    cancelAnimationFrame(autoScroll.current)
    autoScroll.current = requestAnimationFrame(step)
  }
  const stopAutoScroll = () => cancelAnimationFrame(autoScroll.current)

  // ---- Создание записи: тап или долгое нажатие с протяжкой по пустому месту ----

  const updateDraft = () => {
    const p = press.current
    if (!p?.creating) return
    setDraft(createRange(recordsRef.current, p.anchor, timeAtClientY(lastY.current), Date.now()))
  }

  const cancelPress = () => {
    const p = press.current
    if (!p) return
    clearTimeout(p.timer)
    stopAutoScroll()
    press.current = null
    if (p.creating) setDraft(null)
  }

  const onTrackDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dialog || press.current || dragRef.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if ((e.target as HTMLElement).closest('[data-rec]')) return
    const anchor = timeAtClientY(e.clientY)
    if (!createRange(records, anchor, anchor, Date.now())) return
    const track = e.currentTarget
    const p: Press = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, anchor, creating: false, timer: 0 }
    p.timer = window.setTimeout(() => {
      if (press.current !== p) return
      p.creating = true
      navigator.vibrate?.(10)
      try {
        track.setPointerCapture(p.pointerId)
      } catch {
        // указатель уже отпущен
      }
      updateDraft()
      startAutoScroll(updateDraft)
    }, LONG_PRESS)
    lastY.current = e.clientY
    press.current = p
  }

  const onTrackMove = (e: React.PointerEvent) => {
    const p = press.current
    if (!p || e.pointerId !== p.pointerId) return
    lastY.current = e.clientY
    if (p.creating) updateDraft()
    else if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP) cancelPress()
  }

  const onTrackUp = (e: React.PointerEvent) => {
    const p = press.current
    if (!p || e.pointerId !== p.pointerId) return
    clearTimeout(p.timer)
    stopAutoScroll()
    press.current = null
    if (!p.creating) return // тап обрабатывается в onTrackClick
    const range = createRange(records, p.anchor, timeAtClientY(e.clientY), Date.now())
    setDraft(range)
    if (range) {
      setDialog('new')
      // Мышь после протяжки пришлёт ещё и click — он не должен создать вторую запись.
      skipClick.current = performance.now()
    }
  }

  const onTrackClick = (e: React.MouseEvent) => {
    if (dialog || (e.target as HTMLElement).closest('[data-rec]')) return
    if (performance.now() - skipClick.current < 400) return
    if (selected) {
      // Тап мимо выбранной записи только снимает выделение.
      setSelected(null)
      return
    }
    // Тап, которым остановили инерционную прокрутку, записью не считается.
    if (performance.now() - lastScroll.current < 150) return
    const t = timeAtClientY(e.clientY)
    const range = createRange(records, t, t, Date.now())
    if (!range) return
    setDraft(range)
    setDialog('new')
  }

  // ---- Перетаскивание границы записи за ручку ----

  const edgeResult = (d: EdgeDrag, clientY: number): EdgeResult => {
    const raw = timeAtClientY(clientY) + d.offset
    return d.edge === 'start' ? dragStart(d.orig, d.neighbor, raw, Date.now()) : dragEnd(d.orig, d.neighbor, raw, Date.now())
  }

  const updateDrag = () => {
    const d = dragRef.current
    if (!d) return
    d.result = edgeResult(d, lastY.current)
    setDrag({ ...d })
  }

  const onHandleDown = (e: React.PointerEvent<HTMLDivElement>, rec: Rec, edge: Edge) => {
    e.stopPropagation()
    if (dialog || press.current || dragRef.current) return
    const i = records.findIndex((r) => r.id === rec.id)
    const neighbor = edge === 'start' ? records[i - 1] : records[i + 1]
    const edgeTime = edge === 'start' ? rec.start : endOf(rec, Date.now())
    e.currentTarget.setPointerCapture(e.pointerId)
    lastY.current = e.clientY
    dragRef.current = {
      edge,
      orig: rec,
      neighbor,
      offset: edgeTime - timeAtClientY(e.clientY),
      startY: e.clientY,
      moved: false,
      result: { rec, at: edgeTime },
    }
  }

  const onHandleMove = (e: React.PointerEvent) => {
    const d = dragRef.current
    if (!d) return
    lastY.current = e.clientY
    if (!d.moved) {
      if (Math.abs(e.clientY - d.startY) < 4) return
      d.moved = true
      navigator.vibrate?.(10)
      startAutoScroll(updateDrag)
    }
    updateDrag()
  }

  const onHandleUp = () => {
    const d = dragRef.current
    if (!d) return
    stopAutoScroll()
    dragRef.current = null
    setDrag(null)
    // Ручку просто нажали, не сдвинув, — это тап по записи.
    if (!d.moved) setDialog({ id: d.orig.id })
    else apply({ put: d.result.neighbor ? [d.result.rec, d.result.neighbor] : [d.result.rec] })
  }

  const onHandleCancel = () => {
    stopAutoScroll()
    dragRef.current = null
    setDrag(null)
  }

  // ---- Что рисуем ----

  const viewH = window.innerHeight
  const tHi = Math.min(topTime, topTime - ((win - 1) * CHUNK - PAD) / PX_MS)
  const tLo = topTime - ((win + 2) * CHUNK + viewH - PAD) / PX_MS

  const lines = useMemo(() => {
    const out: Array<{ t: number; kind: 'half' | 'hour' | 'day' }> = []
    for (let t = floorTo(tLo, CELL); t <= tHi; t += CELL) {
      const d = new Date(t)
      out.push({ t, kind: d.getMinutes() !== 0 ? 'half' : d.getHours() === 0 ? 'day' : 'hour' })
    }
    return out
  }, [tLo, tHi])

  const visible = recordsIn(records, tLo, tHi, now).map((r) => {
    if (drag?.result.rec.id === r.id) return drag.result.rec
    if (drag?.result.neighbor?.id === r.id) return drag.result.neighbor
    return r
  })

  const editing = dialog && dialog !== 'new' ? records.find((r) => r.id === dialog.id) : undefined
  const closeDialog = () => {
    setDialog(null)
    setDraft(null)
  }

  return (
    <div className="timeline">
      <header className="tl-head">
        <label className="date-btn">
          <span>{fmtDay(headDay, now)}</span>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 9l6 6 6-6" />
          </svg>
          <input
            type="date"
            aria-label="Перейти к дате"
            value={toDateInput(headDay)}
            max={toDateInput(now)}
            onChange={(e) => {
              const day = fromDateInput(e.target.value)
              if (day !== null) setJump({ t: Math.min(day, startOfDay(Date.now())) })
            }}
          />
        </label>
        {!atTop && (
          <button className="btn small" onClick={() => scroller.current!.scrollTo({ top: 0 })}>
            К сейчас ↑
          </button>
        )}
      </header>

      <div className="tl-scroll" ref={scroller} onScroll={onScroll} onContextMenu={(e) => e.preventDefault()}>
        <div
          className={`tl-track hs-${prefs.handleStyle} hg-${handleGroup} hp-${prefs.handlePos}`}
          style={{ height: PAD + days * DAY * PX_MS }}
          onPointerDown={onTrackDown}
          onPointerMove={onTrackMove}
          onPointerUp={onTrackUp}
          onPointerCancel={cancelPress}
          onClick={onTrackClick}
        >
          <div className="tl-future" style={{ height: yOf(now) }} />

          {lines.map(({ t, kind }) => (
            <div key={t} className={'tl-line ' + kind} style={{ top: yOf(t) }}>
              {kind !== 'half' && <span className="tl-hour">{fmtTime(t)}</span>}
              {kind === 'day' && <span className="tl-day">{fmtDate(t - 1, now)} ↓</span>}
            </div>
          ))}

          {visible.map((r, i) => {
            const a = activityOf(activities, r.activityId)
            const end = endOf(r, now)
            // Целые пиксели экрана: иначе края соседних записей и их ручки расходятся на пиксель.
            const top = snapPx(yOf(end))
            const h = Math.max(3, snapPx(yOf(r.start)) - top)
            const isSelected = selected === r.id
            const withHandles = prefs.handleShow === 'always' || isSelected
            const prev = visible[i - 1]
            const next = visible[i + 1]
            const cls = [
              'tl-rec',
              h < 20 && 'tiny',
              h < 30 && 'short',
              h >= 40 && 'tall',
              r.end === null && 'running',
              isSelected && 'sel',
              withHandles && 'has-h',
              // общая граница с соседом: ручкам может понадобиться разъехаться
              prev && endOf(prev, now) === r.start && 'touch-start',
              next && next.start === end && 'touch-end',
            ]
            return (
              <div
                key={r.id}
                data-rec
                className={cls.filter(Boolean).join(' ')}
                style={{ top, height: h, background: a.color, color: inkOn(a.color), '--c': a.color } as React.CSSProperties}
                onClick={() => {
                  if (prefs.handleShow === 'selected' && !isSelected) setSelected(r.id)
                  else setDialog({ id: r.id })
                }}
              >
                {h >= 14 && (
                  <div className="tl-rec-text">
                    <span className="tl-rec-name">
                      {a.icon} {a.name}
                    </span>
                    <span className="tl-rec-time">
                      {fmtTime(r.start)}–{r.end === null ? 'сейчас' : fmtTime(end)} · {fmtDur(end - r.start)}
                    </span>
                  </div>
                )}
                {withHandles &&
                  (['end', 'start'] as const).map((edge) => (
                    <div
                      key={edge}
                      data-handle={edge}
                      className={'tl-handle ' + edge}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => onHandleDown(e, r, edge)}
                      onPointerMove={onHandleMove}
                      onPointerUp={onHandleUp}
                      onPointerCancel={onHandleCancel}
                    >
                      <i />
                    </div>
                  ))}
              </div>
            )
          })}

          {draft && (
            <div className="tl-draft" style={{ top: yOf(draft.end ?? now), height: ((draft.end ?? now) - draft.start) * PX_MS }}>
              <span>
                {fmtTime(draft.start)}–{draft.end === null ? 'сейчас' : fmtTime(draft.end)} · {fmtDur((draft.end ?? now) - draft.start)}
              </span>
            </div>
          )}

          <div className="tl-now" style={{ top: yOf(now) }}>
            <span>{fmtTime(now)}</span>
          </div>

          {drag?.moved && (
            <div className="tl-bubble" style={{ top: yOf(drag.result.at) }}>
              {fmtTime(drag.result.at)}
            </div>
          )}
        </div>
      </div>

      {dialog === 'new' && draft && (
        <RecordDialog
          rec={null}
          range={draft}
          now={now}
          onRange={setDraft}
          onPick={(activityId) => {
            apply({ put: [{ id: newId(), activityId, start: draft.start, end: draft.end }] })
            closeDialog()
          }}
          onDelete={closeDialog}
          onClose={closeDialog}
        />
      )}
      {editing && (
        <RecordDialog
          rec={editing}
          range={editing}
          now={now}
          onRange={(r) => apply({ put: [{ ...editing, ...r }] })}
          onPick={(activityId) => {
            apply({ put: [{ ...editing, activityId }] })
            closeDialog()
          }}
          onDelete={() => {
            apply({ remove: [editing.id] })
            closeDialog()
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
