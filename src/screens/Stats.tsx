import { useMemo, useState } from 'react'
import { useNow } from '../hooks'
import { endOf, recordsIn } from '../model/logic'
import { countedDays, dayStats, sumByActivity } from '../model/stats'
import { DAY, HOUR, addDays, fmtDateShort, fmtDay, fmtDur, fmtWeekday, startOfDay } from '../model/time'
import { activityOf, useStore } from '../store'

type Span = 1 | 7 | 30
const SPANS: Array<{ span: Span; label: string }> = [
  { span: 1, label: 'День' },
  { span: 7, label: '7 дней' },
  { span: 30, label: '30 дней' },
]
const CHART_H = 150

export function Stats({ onOpenDay }: { onOpenDay: (day: number) => void }) {
  const { activities, records } = useStore()
  const now = useNow(60_000)
  const today = startOfDay(now)
  const [span, setSpan] = useState<Span>(7)
  const [lastDay, setLastDay] = useState(today)

  const days = useMemo(() => dayStats(records, lastDay, span, now), [records, lastDay, span, now])
  const prevDays = useMemo(() => dayStats(records, addDays(lastDay, -span), span, now), [records, lastDay, span, now])

  const divisor = countedDays(records, days, now)
  const totals = sumByActivity(days)
  const prevTotals = sumByActivity(prevDays)
  const prevDivisor = countedDays(records, prevDays, now)
  const hasPrev = span > 1 && prevDays.some((d) => d.total > 0)
  const tracked = days.reduce((s, d) => s + d.total, 0)
  const order = (id: string) => activities.findIndex((a) => a.id === id)
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1])

  const firstDay = days[0].day
  const title = span === 1 ? fmtDay(lastDay, now) : `${fmtDateShort(firstDay)} – ${fmtDateShort(lastDay)}`
  const maxHours = Math.max(...days.map((d) => d.total)) / HOUR
  const yMax = Math.min(24, Math.max(4, Math.ceil(maxHours / 4) * 4))

  return (
    <div className="stats">
      <div className="seg">
        {SPANS.map((s) => (
          <button key={s.span} className={span === s.span ? 'on' : ''} onClick={() => setSpan(s.span)}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="period">
        <button className="icon-btn" onClick={() => setLastDay(addDays(lastDay, -span))} aria-label="Раньше">
          ‹
        </button>
        <div className="period-title">{title}</div>
        <button className="icon-btn" disabled={lastDay >= today} onClick={() => setLastDay(Math.min(today, addDays(lastDay, span)))} aria-label="Позже">
          ›
        </button>
      </div>

      <div className="card">
        <div className="hero">
          <span className="hero-num">{fmtDur(tracked / (span === 1 ? 1 : divisor))}</span>
          <span className="hero-label">{span === 1 ? 'отслежено за день' : 'отслежено в день в среднем'}</span>
        </div>

        {span === 1 ? (
          <>
            <div className="strip">
              {recordsIn(records, lastDay, addDays(lastDay, 1), now).map((r) => {
                const from = Math.max(r.start, lastDay)
                const to = Math.min(endOf(r, now), addDays(lastDay, 1))
                const a = activityOf(activities, r.activityId)
                return (
                  <i
                    key={r.id}
                    title={`${a.name}: ${fmtDur(to - from)}`}
                    style={{ left: `${((from - lastDay) / DAY) * 100}%`, width: `${((to - from) / DAY) * 100}%`, background: a.color }}
                  />
                )
              })}
            </div>
            <div className="strip-axis">
              {[0, 6, 12, 18, 24].map((h) => (
                <span key={h}>{h}:00</span>
              ))}
            </div>
            <button className="btn small" onClick={() => onOpenDay(lastDay)}>
              Открыть в расписании
            </button>
          </>
        ) : (
          <div className="chart">
            <div className="chart-plot" style={{ height: CHART_H }}>
              {[1, 0.5, 0].map((f) => (
                <div key={f} className="grid-line" style={{ bottom: f * CHART_H }}>
                  <span>{yMax * f}ч</span>
                </div>
              ))}
              <div className="bars">
                {days.map((d) => (
                  <button
                    key={d.day}
                    className="bar-col"
                    title={`${fmtDay(d.day, now)}: ${fmtDur(d.total)}`}
                    aria-label={`${fmtDay(d.day, now)}: ${fmtDur(d.total)}`}
                    onClick={() => {
                      setLastDay(d.day)
                      setSpan(1)
                    }}
                  >
                    <div className="bar">
                      {[...d.byActivity.entries()]
                        .sort((a, b) => order(a[0]) - order(b[0]))
                        .map(([id, ms]) => (
                          <i key={id} style={{ height: (ms / HOUR / yMax) * CHART_H, background: activityOf(activities, id).color }} />
                        ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div className="bars-axis">
              {days.map((d, i) => (
                <span key={d.day}>{span === 7 ? fmtWeekday(d.day) : (days.length - 1 - i) % 5 === 0 ? new Date(d.day).getDate() : ''}</span>
              ))}
            </div>
            <div className="chart-note">Нажми на столбик, чтобы открыть день</div>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="hint">За этот период записей нет.</p>
      ) : (
        <div className="card list">
          {rows.map(([id, ms]) => {
            const a = activityOf(activities, id)
            const avg = ms / divisor
            const delta = avg - (prevTotals.get(id) ?? 0) / prevDivisor
            return (
              <div key={id} className="stat-row">
                <div className="stat-icon" style={{ background: a.color }}>
                  {a.icon}
                </div>
                <div className="stat-main">
                  <div className="stat-line">
                    <span className="stat-name">{a.name}</span>
                    <span className="stat-value">{span === 1 ? fmtDur(ms) : `${fmtDur(avg)} в день`}</span>
                  </div>
                  <div className="meter">
                    <i style={{ width: `${(ms / rows[0][1]) * 100}%`, background: a.color }} />
                  </div>
                  <div className="stat-line sub">
                    <span>
                      {Math.round((ms / tracked) * 100)}%{span > 1 && ` · всего ${fmtDur(ms)}`}
                    </span>
                    {hasPrev && Math.abs(delta) >= 60_000 && (
                      <span>
                        {delta > 0 ? '▲' : '▼'} {fmtDur(Math.abs(delta))} к прошлому периоду
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
