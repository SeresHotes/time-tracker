import { useEffect, useMemo, useRef, useState } from 'react'
import { extractEmoji, loadEmojiData, searchEmoji, type EmojiGroup } from '../model/emoji'
import { ICONS } from '../model/types'

const POPULAR: EmojiGroup = { name: 'Популярные', icon: '⭐', items: ICONS.map((e) => [e, '|']) }

/** Выбор иконки: поиск по названию (рус/англ), вкладки групп и полный набор эмодзи. */
export function EmojiPicker({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  const [groups, setGroups] = useState<EmojiGroup[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [query, setQuery] = useState('')
  const [activeGroup, setActiveGroup] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)
  const sectionRefs = useRef<Array<HTMLElement | null>>([])

  useEffect(() => {
    let alive = true
    loadEmojiData().then(
      (d) => alive && setGroups(d),
      () => alive && setLoadError(true),
    )
    return () => {
      alive = false
    }
  }, [])

  const sections = useMemo(() => [POPULAR, ...(groups ?? [])], [groups])
  const results = useMemo(() => (groups ? searchEmoji(groups, query) : []), [groups, query])
  const typed = extractEmoji(query)
  const searching = query.trim() !== ''

  const jumpTo = (i: number) => {
    setActiveGroup(i)
    const el = sectionRefs.current[i]
    if (el) scrollRef.current?.scrollTo({ top: el.offsetTop, behavior: 'smooth' })
  }

  // Подсветка вкладки той группы, до которой долистали.
  const onScroll = () => {
    const box = scrollRef.current
    if (!box || searching) return
    const top = box.scrollTop + 8
    let cur = 0
    sectionRefs.current.forEach((el, i) => {
      if (el && el.offsetTop <= top) cur = i
    })
    if (cur !== activeGroup) setActiveGroup(cur)
  }

  // Касание вкладок и сетки прячет экранную клавиатуру, иначе она закрывает половину списка.
  const hideKeyboard = () => {
    const el = document.activeElement
    if (el instanceof HTMLInputElement) el.blur()
  }

  const item = (emoji: string, label: string) => (
    <button key={emoji} title={label || undefined} aria-label={label || emoji} className={'emoji-item' + (value === emoji ? ' on' : '')} onClick={() => onChange(emoji)}>
      {emoji}
    </button>
  )

  return (
    <div className="emoji-picker">
      <input className="input" type="search" placeholder="Поиск иконки: кофе, car, 🍕…" value={query} enterKeyHint="search" onChange={(e) => setQuery(e.target.value)} />

      {!searching && (
        <div className="emoji-tabs" onPointerDown={hideKeyboard}>
          {sections.map((s, i) => (
            <button key={s.name} title={s.name} aria-label={s.name} className={'emoji-tab' + (activeGroup === i ? ' on' : '')} onClick={() => jumpTo(i)}>
              {s.icon}
            </button>
          ))}
        </div>
      )}

      <div className="emoji-scroll" ref={scrollRef} onScroll={onScroll} onPointerDown={hideKeyboard}>
        {searching ? (
          <>
            {typed && <div className="emoji-grid">{item(typed, 'Введённый эмодзи')}</div>}
            {!groups && !loadError && <p className="hint">Загрузка…</p>}
            {groups && results.length > 0 && <div className="emoji-grid">{results.map((r) => item(r.emoji, r.label))}</div>}
            {groups && !results.length && !typed && <p className="hint">Ничего не найдено. Можно вставить любой эмодзи с клавиатуры.</p>}
          </>
        ) : (
          sections.map((s, i) => (
            <section
              key={s.name}
              className="emoji-section"
              ref={(el) => {
                sectionRefs.current[i] = el
              }}
            >
              <h3>{s.name}</h3>
              <div className="emoji-grid">{s.items.map(([e, text]) => item(e, text.slice(0, text.indexOf('|'))))}</div>
            </section>
          ))
        )}
        {!searching && !groups && !loadError && <p className="hint">Загрузка всех иконок…</p>}
        {loadError && <p className="hint">Не удалось загрузить полный набор иконок.</p>}
      </div>
    </div>
  )
}
