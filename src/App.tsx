import { useEffect, useState } from 'react'
import { useStore } from './store'
import { Home } from './screens/Home'
import { Timeline } from './screens/Timeline'
import { Stats } from './screens/Stats'
import { Settings } from './screens/Settings'

type Tab = 'home' | 'timeline' | 'stats' | 'settings'

const TABS: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'home', label: 'Сейчас', icon: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z' },
  { id: 'timeline', label: 'Расписание', icon: 'M4 5h16M4 12h16M4 19h16M8 5v0M8 12v0' },
  { id: 'stats', label: 'Статистика', icon: 'M5 20V10M12 20V4M19 20v-7' },
  { id: 'settings', label: 'Настройки', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4' },
]

export function App() {
  const ready = useStore((s) => s.ready)
  const init = useStore((s) => s.init)
  const [tab, setTab] = useState<Tab>('home')
  /** День, к которому расписание должно прокрутиться при открытии. */
  const [jumpDay, setJumpDay] = useState<number | null>(null)

  useEffect(() => {
    init()
  }, [init])

  if (!ready) return null

  return (
    <div className="app">
      <main className="screen">
        {tab === 'home' && <Home />}
        {tab === 'timeline' && <Timeline initialDay={jumpDay} />}
        {tab === 'stats' && (
          <Stats
            onOpenDay={(day) => {
              setJumpDay(day)
              setTab('timeline')
            }}
          />
        )}
        {tab === 'settings' && <Settings />}
      </main>
      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={'tab' + (tab === t.id ? ' on' : '')}
            onClick={() => {
              setJumpDay(null)
              setTab(t.id)
            }}
          >
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={t.icon} />
            </svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
