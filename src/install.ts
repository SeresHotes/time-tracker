import { create } from 'zustand'

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const MANIFEST = `${import.meta.env.BASE_URL}manifest.webmanifest`

/** Была ли ссылка на манифест в странице в момент запуска (до нашей подстраховки). */
export const manifestLinkWasPresent = !!document.querySelector('link[rel="manifest"]')

// Подстраховка: на части устройств страница приходит без ссылки на манифест — добавляем её сами.
if (!manifestLinkWasPresent) {
  const link = document.createElement('link')
  link.rel = 'manifest'
  link.href = MANIFEST
  document.head.appendChild(link)
}

export const useInstall = create<{ prompt: InstallPromptEvent | null; installed: boolean }>(() => ({
  prompt: null,
  installed: matchMedia('(display-mode: standalone)').matches,
}))

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  useInstall.setState({ prompt: e as InstallPromptEvent })
})
window.addEventListener('appinstalled', () => useInstall.setState({ prompt: null, installed: true }))

export async function install() {
  const { prompt } = useInstall.getState()
  if (!prompt) return
  await prompt.prompt()
  await prompt.userChoice
  useInstall.setState({ prompt: null })
}

/** Сведения для разбора проблем с установкой. */
export async function diagnose(): Promise<string> {
  let manifest: string
  try {
    const r = await fetch(MANIFEST, { cache: 'no-store' })
    manifest = r.ok ? `загружается, значков: ${(await r.json()).icons?.length ?? 0}` : `ошибка ${r.status}`
  } catch {
    manifest = 'не загрузился'
  }
  const sw = await navigator.serviceWorker?.getRegistration()
  return [
    `Ссылка на манифест в странице: ${manifestLinkWasPresent ? 'была' : 'НЕ БЫЛО, добавлена приложением'}`,
    `Манифест: ${manifest}`,
    `Service worker: ${sw?.active ? 'работает' : 'нет'}, управляет страницей: ${navigator.serviceWorker?.controller ? 'да' : 'нет'}`,
    `Браузер предложил установку: ${useInstall.getState().prompt ? 'да' : 'нет'}`,
    `Запущено как приложение: ${useInstall.getState().installed ? 'да' : 'нет'}`,
    `Адрес: ${location.href}`,
    `Окно верхнего уровня: ${window.top === window ? 'да' : 'нет (страница встроена в другую)'}`,
    navigator.userAgent,
  ].join('\n')
}
