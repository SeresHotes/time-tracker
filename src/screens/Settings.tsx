import { useRef, useState } from 'react'
import { diagnose, install, useInstall } from '../install'
import { HANDLE_STYLES, usePrefs, type Prefs } from '../prefs'
import { useStore, type Backup } from '../store'
import { checkForUpdate } from '../update'

export function Settings() {
  const { activities, records, saveActivity, exportData, importData } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const prefs = usePrefs()
  const canInstall = useInstall((s) => s.prompt !== null)
  const [diag, setDiag] = useState('')
  const [copied, setCopied] = useState(false)
  const [updateMsg, setUpdateMsg] = useState('')
  const archived = activities.filter((a) => a.archived)

  const update = async () => {
    setUpdateMsg('Проверяю…')
    const r = await checkForUpdate()
    setUpdateMsg(
      r === 'updating' ? 'Скачиваю новую версию, приложение перезагрузится…' : r === 'latest' ? 'У вас последняя версия' : 'Не удалось проверить (нет интернета?)',
    )
  }

  const doExport = () => {
    const blob = new Blob([JSON.stringify(exportData())], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `time-tracker-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const doImport = async (f: File) => {
    try {
      const data = JSON.parse(await f.text()) as Backup
      if (!confirm(`Заменить все текущие данные данными из файла (записей: ${data.records?.length ?? 0})?`)) return
      await importData(data)
      setMessage('Данные загружены.')
    } catch (e) {
      setMessage(`Не получилось: ${e instanceof Error ? e.message : 'файл не читается'}`)
    }
  }

  return (
    <div className="settings">
      <h2>Данные</h2>
      <div className="card pad">
        <p>
          Все данные хранятся только на этом устройстве: занятий — {activities.length}, записей — {records.length}. Сохраняй копию время от времени:
          браузер может очистить хранилище сайта.
        </p>
        <div className="row">
          <button className="btn primary" onClick={doExport}>
            Сохранить копию
          </button>
          <button className="btn" onClick={() => file.current?.click()}>
            Загрузить из копии
          </button>
        </div>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) doImport(f)
          }}
        />
        {message && <p className="hint">{message}</p>}
      </div>

      <h2>Расписание</h2>
      <div className="card pad">
        <label className="field">
          <span>Вид ручек для границ записи</span>
          <select className="input" value={prefs.handleStyle} onChange={(e) => prefs.set({ handleStyle: e.target.value as Prefs['handleStyle'] })}>
            {HANDLE_STYLES.map((h) => (
              <option key={h.id} value={h.id}>
                {h.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Где стоят ручки</span>
          <select className="input" value={prefs.handlePos} onChange={(e) => prefs.set({ handlePos: e.target.value as Prefs['handlePos'] })}>
            <option value="sides">По краям</option>
            <option value="center">По центру</option>
          </select>
        </label>
        <label className="field">
          <span>Когда показывать ручки</span>
          <select className="input" value={prefs.handleShow} onChange={(e) => prefs.set({ handleShow: e.target.value as Prefs['handleShow'] })}>
            <option value="always">Всегда</option>
            <option value="selected">Только у выбранной записи (первый тап выбирает, второй открывает)</option>
          </select>
        </label>
      </div>

      {archived.length > 0 && (
        <>
          <h2>Скрытые занятия</h2>
          <div className="card list">
            {archived.map((a) => (
              <div key={a.id} className="stat-row">
                <div className="stat-icon" style={{ background: a.color }}>
                  {a.icon}
                </div>
                <div className="stat-main">
                  <div className="stat-line">
                    <span className="stat-name">{a.name}</span>
                    <button className="btn small" onClick={() => saveActivity({ ...a, archived: false })}>
                      Вернуть
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <h2>Приложение</h2>
      <div className="card pad">
        <p>
          Версия {__APP_VERSION__} от {new Date(__BUILD_TIME__).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
        </p>
        <div className="row center">
          <button className="btn primary" onClick={update}>
            Обновить
          </button>
          {updateMsg && <span className="hint">{updateMsg}</span>}
        </div>
        <div className="row">
          {canInstall && (
            <button className="btn primary" onClick={install}>
              Установить приложение
            </button>
          )}
          <button className="btn" onClick={async () => {
            setCopied(false)
            setDiag(await diagnose())
          }}>
            Диагностика установки
          </button>
        </div>
        {diag && (
          <>
            <button
              className="btn small"
              style={{ marginTop: 12 }}
              onClick={() => navigator.clipboard.writeText(diag).then(() => setCopied(true), () => setCopied(false))}
            >
              {copied ? 'Скопировано' : 'Скопировать'}
            </button>
            <pre className="diag">{diag}</pre>
          </>
        )}
      </div>
    </div>
  )
}
