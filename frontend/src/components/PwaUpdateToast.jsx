import { useRegisterSW } from 'virtual:pwa-register/react'
import { RefreshCw, X } from 'lucide-react'
import './PwaUpdateToast.css'

// Registers the generated service worker and surfaces the two meaningful
// lifecycle events: the app shell is now available offline, and a newer build
// is waiting to be activated.
export default function PwaUpdateToast() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error('Service worker registration failed:', error)
    },
  })

  const close = () => {
    setOfflineReady(false)
    setNeedRefresh(false)
  }

  if (!offlineReady && !needRefresh) return null

  return (
    <div className="pwa-toast" role="status" aria-live="polite">
      <RefreshCw size={16} className="pwa-toast__icon" aria-hidden="true" />
      <span className="pwa-toast__text">
        {needRefresh
          ? 'A new version of Tauche is available.'
          : 'Tauche is ready to work offline.'}
      </span>
      {needRefresh && (
        <button
          type="button"
          className="pwa-toast__action"
          onClick={() => updateServiceWorker(true)}
        >
          Reload
        </button>
      )}
      <button
        type="button"
        className="pwa-toast__close"
        onClick={close}
        aria-label="Dismiss"
      >
        <X size={14} />
      </button>
    </div>
  )
}
