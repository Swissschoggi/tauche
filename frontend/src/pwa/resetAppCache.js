/**
 * Unregisters every service worker and clears the Cache Storage, then reloads.
 * This is the escape hatch for a stale PWA shell (old app code mixed with new
 * chunks, a blank lazy route, or broken cached imagery).
 */
export async function resetAppCache() {
  try {
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(registrations.map((registration) => registration.unregister()))
    }
  } catch (err) {
    console.warn("Failed to unregister service workers:", err)
  }

  try {
    if ("caches" in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map((key) => caches.delete(key)))
    }
  } catch (err) {
    console.warn("Failed to clear caches:", err)
  }

  window.location.reload()
}
