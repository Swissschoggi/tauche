import { useEffect, useState, useCallback } from "react"

// Wraps the beforeinstallprompt flow (Chrome/Edge/Android) and exposes
// whether the app is already running standalone (installed), so the UI
// can hide the "Install" action where it doesn't apply (iOS Safari has
// no programmatic prompt at all - there we just show instructions).
export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [isStandalone, setIsStandalone] = useState(false)

  useEffect(() => {
    const standaloneQuery = window.matchMedia("(display-mode: standalone)")
    const updateStandalone = () =>
      setIsStandalone(standaloneQuery.matches || window.navigator.standalone === true)

    updateStandalone()
    standaloneQuery.addEventListener("change", updateStandalone)

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault()
      setDeferredPrompt(event)
    }
    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      updateStandalone()
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    window.addEventListener("appinstalled", handleAppInstalled)

    return () => {
      standaloneQuery.removeEventListener("change", updateStandalone)
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      window.removeEventListener("appinstalled", handleAppInstalled)
    }
  }, [])

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return null
    deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    setDeferredPrompt(null)
    return choice.outcome
  }, [deferredPrompt])

  const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent)

  return {
    canInstall: Boolean(deferredPrompt),
    isStandalone,
    isIos,
    promptInstall,
  }
}
