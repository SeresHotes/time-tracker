import { useState } from 'react'
import { COLORS, ICONS, newId, type Activity } from '../model/types'
import { useStore } from '../store'
import { EmojiPicker } from './EmojiPicker'
import { Sheet } from './Sheet'

/** Создание и правка занятия: название, иконка, цвет. */
export function ActivityEditor({ activity, onClose }: { activity: Activity | null; onClose: () => void }) {
  const { activities, records, saveActivity, removeActivity, moveActivity } = useStore()
  const [name, setName] = useState(activity?.name ?? '')
  const [icon, setIcon] = useState(activity?.icon ?? ICONS[0])
  const [color, setColor] = useState(activity?.color ?? COLORS[activities.length % COLORS.length])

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
        <div className="swatches">
          {COLORS.map((c) => (
            <button key={c} className={'swatch' + (c === color ? ' on' : '')} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />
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
