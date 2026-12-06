import { registerSW } from 'virtual:pwa-register'

// autoUpdate: как только новый service worker установился, он берёт управление и страница перезагружается.
registerSW({ immediate: true })

export type UpdateResult = 'updating' | 'latest' | 'error'

/** Спрашивает у сервера новую версию; если она есть, страница перезагрузится в неё. */
export async function checkForUpdate(): Promise<UpdateResult> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (!reg) {
      location.reload()
      return 'updating'
    }
    await reg.update()
    if (reg.installing || reg.waiting) {
      // на случай, если автоматическая перезагрузка не сработает
      setTimeout(() => location.reload(), 8000)
      return 'updating'
    }
    return 'latest'
  } catch {
    return 'error'
  }
}
