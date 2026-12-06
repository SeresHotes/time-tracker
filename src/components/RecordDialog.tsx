import { nudge, type Range } from '../model/logic'
import { MIN, fmtDate, fmtDur, fmtTime } from '../model/time'
import { inkOn, type Rec } from '../model/types'
import { useStore } from '../store'
import { FitText } from './FitText'
import { Sheet } from './Sheet'

interface Props {
  /** Существующая запись; null — создаётся новая. */
  rec: Rec | null
  range: Range
  now: number
  /** Сдвинули время кнопками. */
  onRange: (r: Range) => void
  onPick: (activityId: string) => void
  onDelete: () => void
  onClose: () => void
}

const STEPS = [-5, -1, 1, 5]

/** Один диалог и для новой записи, и для существующей: время, занятие, удаление. */
export function RecordDialog({ rec, range, now, onRange, onPick, onDelete, onClose }: Props) {
  const activities = useStore((s) => s.activities)
  const records = useStore((s) => s.records)
  const end = range.end ?? now

  const timeRow = (edge: 'start' | 'end') => {
    const value = edge === 'start' ? range.start : end
    const running = edge === 'end' && range.end === null
    return (
      <div className="time-row">
        <span className="time-label">{edge === 'start' ? 'Начало' : 'Конец'}</span>
        {STEPS.map((m, i) => {
          const next = nudge(records, { ...range, id: rec?.id }, edge, m * MIN, now)
          const same = next.start === range.start && (next.end ?? now) === end
          const btn = (
            <button key={m} className="step" disabled={same || (running && m > 0)} onClick={() => onRange(next)}>
              {m > 0 ? `+${m}` : `−${-m}`}
            </button>
          )
          // Время стоит посередине между «минусами» и «плюсами».
          return i === 2 ? [<span key="v" className="time-value">{running ? 'сейчас' : fmtTime(value)}</span>, btn] : btn
        })}
      </div>
    )
  }

  return (
    <Sheet title={rec ? 'Запись' : 'Новая запись'} onClose={onClose}>
      <div className="rec-dialog">
        <div className="rec-sub">
          {fmtDate(range.start, now)} · {fmtDur(end - range.start)}
        </div>
        {timeRow('start')}
        {timeRow('end')}

        <div className="label">{rec ? 'Занятие' : 'Чем занимался?'}</div>
        <div className="pick-grid">
          {activities
            .filter((a) => !a.archived || a.id === rec?.activityId)
            .map((a) => (
              <button key={a.id} className={'pick' + (a.id === rec?.activityId ? ' on' : '')} style={{ background: a.color, color: inkOn(a.color) }} onClick={() => onPick(a.id)}>
                <span className="pick-icon">{a.icon}</span>
                <FitText className="pick-name" text={a.name} max={14.5} />
              </button>
            ))}
        </div>

        {rec && (
          <button className="btn danger wide" onClick={onDelete}>
            Удалить запись
          </button>
        )}
      </div>
    </Sheet>
  )
}
