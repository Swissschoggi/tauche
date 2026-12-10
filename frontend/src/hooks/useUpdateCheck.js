import { useCallback, useState } from "react"
import { getAppVersion } from "../api/diveApi"
import { APP_COMMIT, APP_VERSION, shortCommit } from "../version"

const PLACEHOLDERS = new Set(["", "dev", "unknown", "0.0.0", "null"])

function isMeaningful(value) {
  return typeof value === "string" && !PLACEHOLDERS.has(value.trim().toLowerCase())
}

async function waitForInstalledWorker(registration) {
  if (registration.waiting) return registration.waiting
  if (!registration.installing) return null

  const worker = registration.installing
  await new Promise((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      worker.removeEventListener("statechange", onStateChange)
      resolve()
    }
    const onStateChange = () => {
      if (worker.state === "installed" || worker.state === "redundant") finish()
    }
    worker.addEventListener("statechange", onStateChange)
    setTimeout(finish, 5000)
  })
  return registration.waiting || null
}

/**
 * Manual "check for updates" for the self-hosted install. It combines:
 *  - the browser service worker update check (new app shell), and
 *  - a same-origin /api/version comparison (server was redeployed while the
 *    browser still has a cached frontend).
 *
 * Nothing is sent off-device; the check only talks to this deployment.
 */
export function useUpdateCheck() {
  const [status, setStatus] = useState("idle")
  const [message, setMessage] = useState("")
  const [lastChecked, setLastChecked] = useState(null)
  const [serverInfo, setServerInfo] = useState(null)
  const [waitingWorker, setWaitingWorker] = useState(null)

  const checkForUpdates = useCallback(async () => {
    setStatus("checking")
    setMessage("")

    let worker = null
    let serviceWorkerAvailable = false
    try {
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.getRegistration()
        if (registration) {
          serviceWorkerAvailable = true
          try {
            await registration.update()
          } catch (err) {
            console.warn("Service worker update check failed:", err)
          }
          worker = await waitForInstalledWorker(registration)
        }
      }
    } catch (err) {
      console.warn("Service worker check unavailable:", err)
    }

    let server = null
    try {
      server = await getAppVersion()
    } catch (err) {
      console.warn("Server version check failed:", err)
    }
    setServerInfo(server)

    const commitMismatch = isMeaningful(APP_COMMIT)
      && isMeaningful(server?.commit)
      && shortCommit(server.commit) !== shortCommit(APP_COMMIT)
    const versionMismatch = isMeaningful(APP_VERSION)
      && isMeaningful(server?.version)
      && server.version !== APP_VERSION
    const hasUpdate = Boolean(worker) || commitMismatch || versionMismatch

    setWaitingWorker(worker)
    setLastChecked(new Date())

    if (hasUpdate) {
      setStatus("update")
      setMessage(
        commitMismatch && !worker
          ? `This server is running build ${server.commit}. Reload to switch to the new version.`
          : "A new version of Tauche is ready. Reload to update."
      )
    } else if (server || serviceWorkerAvailable) {
      setStatus("current")
      setMessage("You're running the latest version.")
    } else {
      setStatus("error")
      setMessage("Couldn't check for updates. You may be offline or this browser doesn't support it.")
    }
  }, [])

  const applyUpdate = useCallback(() => {
    if (!waitingWorker) {
      window.location.reload()
      return
    }
    let reloaded = false
    const reload = () => {
      if (reloaded) return
      reloaded = true
      window.location.reload()
    }
    navigator.serviceWorker?.addEventListener("controllerchange", reload, { once: true })
    waitingWorker.postMessage({ type: "SKIP_WAITING" })
    setTimeout(reload, 1500)
  }, [waitingWorker])

  return { status, message, lastChecked, serverInfo, checkForUpdates, applyUpdate }
}
