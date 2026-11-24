import { useRegisterSW } from 'virtual:pwa-register/react'

// Shows a small toast when:
//  - the app has been cached and is ready to work offline (first install)
//  - a new version has been fetched and is waiting to be activated
// Kept deliberately framework-agnostic / inline-styled so it has zero
// dependency on the rest of the app's CSS and can't be hidden by it.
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
    <div
      role="status"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: '1.25rem',
        transform: 'translateX(-50%)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.75rem 1rem',
        borderRadius: '0.75rem',
        background: 'rgba(15, 38, 64, 0.95)',
        border: '1px solid rgba(56, 189, 248, 0.35)',
        boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
        color: '#e8edf3',
        fontSize: '0.9rem',
        backdropFilter: 'blur(8px)',
        maxWidth: 'calc(100vw - 2rem)',
      }}
    >
      <span>
        {needRefresh
          ? 'A new version of Tauche is available.'
          : 'Tauche is ready to work offline.'}
      </span>
      {needRefresh && (
        <button
          onClick={() => updateServiceWorker(true)}
          style={{
            background: '#38bdf8',
            color: '#020617',
            border: 'none',
            borderRadius: '0.5rem',
            padding: '0.35rem 0.75rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Reload
        </button>
      )}
      <button
        onClick={close}
        aria-label="Dismiss"
        style={{
          background: 'transparent',
          border: 'none',
          color: '#94a3b8',
          cursor: 'pointer',
          fontSize: '1rem',
          lineHeight: 1,
        }}
      >
        ✕
      </button>
    </div>
  )
}
