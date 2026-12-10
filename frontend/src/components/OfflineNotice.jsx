import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'
import './OfflineNotice.css'

// A persistent, non-blocking state when the browser drops its connection.
// The service worker has already cached the app shell, so the SPA keeps
// rendering; this makes the offline condition explicit instead of leaving the
// user wondering why background data is stale.
export default function OfflineNotice() {
  const [isOffline, setIsOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)

  useEffect(() => {
    const goOnline = () => setIsOffline(false)
    const goOffline = () => setIsOffline(true)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  if (!isOffline) return null

  return (
    <div className="offline-notice" role="status" aria-live="polite">
      <WifiOff size={16} aria-hidden="true" />
      <div>
        <strong>You're offline</strong>
        <span>Showing cached data. Changes will sync when the connection returns.</span>
      </div>
    </div>
  )
}
