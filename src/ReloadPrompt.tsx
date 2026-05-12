import { useRegisterSW } from 'virtual:pwa-register/react'
import './ReloadPrompt.css'

export function ReloadPrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(registration) {
      if (registration) {
        // Check for updates every hour
        setInterval(() => registration.update(), 60 * 60 * 1000)
      }
    },
    onRegisterError(error) {
      console.error('SW registration error', error)
    },
  })

  const close = () => {
    setOfflineReady(false)
    setNeedRefresh(false)
  }

  if (!offlineReady && !needRefresh) return null

  return (
    <div className="pwa-toast" role="alert" aria-labelledby="toast-message">
      <div className="pwa-message" id="toast-message">
        {offlineReady ? (
          <span>App ready to work offline.</span>
        ) : (
          <span>New content available, click reload to update.</span>
        )}
      </div>
      <div className="pwa-actions">
        {needRefresh && (
          <button className="pwa-btn" onClick={() => updateServiceWorker(true)}>
            Reload
          </button>
        )}
        <button className="pwa-btn" onClick={close}>
          Close
        </button>
      </div>
    </div>
  )
}
