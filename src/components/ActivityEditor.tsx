import { useState } from 'react'
import { COLORS, ICONS, MAIN_COLORS, PALETTE_COLUMNS, inkOn, newId, type Activity } from '../model/types'
import { useStore } from '../store'
import { EmojiPicker } from './EmojiPicker'
import { Sheet } from './Sheet'

/** Цвет для нового занятия: первый из насыщенных тонов, который ещё не занят. */
function freeColor(used: string[]): string {
  // Берём тона через один-два по кругу, чтобы соседние занятия заметно различались.
  const order = MAIN_COLORS.map((_, i) => MAIN_COLORS[(i * 5 + 7) % MAIN_COLORS.length])
  return order.find((c) => !used.includes(c)) ?? order[used.length % order.length]
}

/** Создание и правка занятия: название, иконка, цвет. */
export function ActivityEditor({ activity, onClose }: { activity: Activity | null; onClose: () => void }) {
  const { activities, records, saveActivity, removeActivity, moveActivity } = useStore()
  const [name, setName] = useState(activity?.name ?? '')
  const [icon, setIcon] = useState(activity?.icon ?? ICONS[0])
  const [color, setColor] = useState(() => activity?.color ?? freeColor(activities.map((a) => a.color)))

  const save = () => {
    const order = activity?.order ?? Math.max(-1, ...activities.map((a) => a.order)) + 1
    saveActivity({ id: activity?.id ?? newId(), name: name.trim() || 'Без названия', icon, color, order, archived: false })
    onClose()
  }

  const remove = () => {
    if (!activity) return
    const used = records.some((r) => r.activityId === activity.id)
    const text = used
      ? `Убрать «${activity.name}» с главного экрана? Записи останутся в истории, занятие можно вернуть в настройках.`
      : `Удалить «${activity.name}»?`
    if (confirm(text)) {
      removeActivity(activity.id)
      onClose()
    }
  }

  return (
    <Sheet title={activity ? 'Занятие' : 'Новое занятие'} onClose={onClose}>
      <div className="editor">
        <div className="editor-top">
          <div className="preview" style={{ background: color }}>
            {icon}
          </div>
          <input className="input" placeholder="Название" value={name} maxLength={30} autoFocus={!activity} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="label">Цвет</div>
        <div className="swatches" style={{ gridTemplateColumns: `repeat(${PALETTE_COLUMNS}, 1fr)` }}>
          {/* Цвет не из палитры (у старых занятий) показываем отдельным квадратиком. */}
          {(COLORS.includes(color) ? COLORS : [color, ...COLORS]).map((c) => (
            <button key={c} className={'swatch' + (c === color ? ' on' : '')} style={{ background: c, color: inkOn(c) }} onClick={() => setColor(c)} aria-label={c} />
          ))}
        </div>

        <div className="label">Иконка</div>
        <EmojiPicker value={icon} onChange={setIcon} />

        {activity && (
          <div className="row">
            <button className="btn" onClick={() => moveActivity(activity.id, -1)}>
              ← Левее
            </button>
            <button className="btn" onClick={() => moveActivity(activity.id, 1)}>
              Правее →
            </button>
          </div>
        )}

        <div className="row">
          {activity && (
            <button className="btn danger" onClick={remove}>
              Удалить
            </button>
          )}
          <button className="btn primary" onClick={save}>
            Сохранить
          </button>
        </div>
      </div>
    </Sheet>
  )
}
