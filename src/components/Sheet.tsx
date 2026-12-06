import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Шторка снизу. Закрывается тапом по фону и системной кнопкой «назад». */
export function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // Шторка открывается по касанию, и браузер может прислать вдогонку «click» в то же место.
  // Первые мгновения она нажатий не принимает, чтобы этот click ничего в ней не нажал.
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    const id = setTimeout(() => setArmed(true), 350)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    history.pushState({ sheet: true }, '')
    let popped = false
    const onPop = () => {
      popped = true
      closeRef.current()
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      if (!popped) history.back()
    }
  }, [])

  return (
    <div className="sheet-wrap" style={armed ? undefined : { pointerEvents: 'none' }}>
      <div className="sheet-back" onClick={onClose} />
      <div className="sheet" role="dialog">
        <div className="sheet-head">
          <div className="sheet-title">{title}</div>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
