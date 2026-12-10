import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { getDiverProfile, generateApiKey, getApiKeys, revokeApiKey } from "../api/diveApi"
import { Sliders, Shield, Activity, Key, Copy, Check, Trash2, Plus, Eye, EyeOff, Download, CheckCircle2, Info, RefreshCw, RotateCw } from "lucide-react"
import { useInstallPrompt } from "../hooks/useInstallPrompt"
import { useUpdateCheck } from "../hooks/useUpdateCheck"
import { resetAppCache } from "../pwa/resetAppCache"
import { APP_VERSION, APP_COMMIT, APP_BUILD_TIME, formatBuildTime, shortCommit, displayVersion } from "../version"
import "./SettingsPage.css"

export default function SettingsPage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [metricSystem, setMetricSystem] = useState(() => {
    return JSON.parse(localStorage.getItem("useMetric") ?? "true")
  })

  const [backendStatus, setBackendStatus] = useState("checking")
  const [latency, setLatency] = useState(null)
  const [saveStatus, setSaveStatus] = useState("")

  const [apiKeys, setApiKeys] = useState([])
  const [newKeyName, setNewKeyName] = useState("")
  const [newKeyValue, setNewKeyValue] = useState(null)
  const [showKeyValue, setShowKeyValue] = useState(true)
  const [apiKeyLoading, setApiKeyLoading] = useState(false)
  const [copiedKeyId, setCopiedKeyId] = useState(null)
  const [revokingKeyId, setRevokingKeyId] = useState(null)
  const [apiKeyError, setApiKeyError] = useState("")
  const { canInstall, isStandalone, isIos, promptInstall } = useInstallPrompt()
  const { status: updateStatus, message: updateMessage, lastChecked, serverInfo, checkForUpdates, applyUpdate } = useUpdateCheck()

  useEffect(() => {
    async function checkBackendAndLoadProfile() {
      const startTime = performance.now()
      try {
        const profileData = await getDiverProfile()
        setProfile(profileData)
        const endTime = performance.now()
        setLatency(Math.round(endTime - startTime))
        setBackendStatus("online")
        loadApiKeys()
      } catch (err) {
        console.error("Backend node handshake failed:", err)
        setBackendStatus("offline")
      }
    }
    checkBackendAndLoadProfile()
  }, [])

  async function loadApiKeys() {
    const keys = await getApiKeys()
    setApiKeys(keys)
  }

  function handleSaveChanges(e) {
    e.preventDefault()
    setSaveStatus("Saving configurations...")
    localStorage.setItem("useMetric", JSON.stringify(metricSystem))
    setTimeout(() => {
      setSaveStatus("Preferences successfully synced!")
      setTimeout(() => setSaveStatus(""), 2000)
    }, 600)
  }

  async function handleGenerateKey(e) {
    e.preventDefault()
    if (!newKeyName.trim()) return
    setApiKeyLoading(true)
    setApiKeyError("")
    try {
      const response = await generateApiKey(newKeyName.trim())
      setNewKeyValue(response.key)
      setNewKeyName("")
      await loadApiKeys()
    } catch (err) {
      setApiKeyError("Failed to generate API key")
      console.error(err)
    } finally {
      setApiKeyLoading(false)
    }
  }

  async function handleRevokeKey(keyId) {
    setRevokingKeyId(keyId)
    try {
      await revokeApiKey(keyId)
      await loadApiKeys()
    } catch (err) {
      console.error("Failed to revoke key:", err)
    } finally {
      setRevokingKeyId(null)
    }
  }

  function handleCopyKey(key) {
    navigator.clipboard.writeText(key)
    setCopiedKeyId("new")
    setTimeout(() => setCopiedKeyId(null), 2000)
  }

  function formatDate(dateStr) {
    if (!dateStr) return "Never"
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric", month: "short", day: "numeric"
    })
  }

  function isExpired(expiresAt) {
    if (!expiresAt) return false
    return new Date(expiresAt) < new Date()
  }

  return (
    <div className="settings-page">
      <button className="btn btn--ghost" onClick={() => navigate("/")}>
        ← Back to Dashboard
      </button>

      <div className="settings-container">
        <div className="settings-header">
          <h2>Control Panel Settings</h2>
          <p>Configure account preferences, unit metrics, and interface toggles</p>
        </div>

        <div className="settings-grid">
          <form className="settings-card" onSubmit={handleSaveChanges}>
            <h3><Sliders size={18} /> Preferences</h3>

            <div className="setting-row">
              <div className="setting-info">
                <label>Unit System</label>
                <span>Choose how measurements are displayed across the app.</span>
              </div>
              <div className="unit-segmented" role="group" aria-label="Unit system">
                <button
                  type="button"
                  className={`unit-seg ${metricSystem ? "unit-seg--active" : ""}`}
                  onClick={() => setMetricSystem(true)}
                >
                  Metric
                </button>
                <button
                  type="button"
                  className={`unit-seg ${!metricSystem ? "unit-seg--active" : ""}`}
                  onClick={() => setMetricSystem(false)}
                >
                  Imperial
                </button>
              </div>
            </div>

            <button type="submit" className="settings-save-btn">
              Apply
            </button>
            {saveStatus && <p className="settings-status-msg">{saveStatus}</p>}
          </form>

          <div className="settings-sidebar">
            <div className="sidebar-node">
              <h4><Activity size={16} /> Backend Node Link</h4>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", margin: "10px 0" }}>
                <span className={`status-indicator ${backendStatus}`}></span>
                <span style={{ fontSize: "13px", fontWeight: "600", textTransform: "uppercase" }}>
                  {backendStatus === "online"
                    ? "Operational"
                    : backendStatus === "offline"
                    ? "Offline"
                    : "Pinging Node..."}
                </span>
              </div>
              {backendStatus === "online" && (
                <p style={{ fontSize: "12px", color: "var(--ink-3)" }}>
                  Latency Response:{" "}
                  <span style={{ color: "#34d399", fontWeight: "600" }}>{latency}ms</span>
                </p>
              )}
            </div>

            <div className="sidebar-node">
              <h4><Shield size={16} /> Account Node</h4>
              <p className="node-email">{profile?.email || "Resolving driver identity..."}</p>
              <span className="node-tag">Authenticated Session</span>
            </div>

            <div className="sidebar-node">
              <h4><Download size={16} /> Install App</h4>
              {isStandalone ? (
                <p className="install-hint install-hint--ok">
                  <CheckCircle2 size={14} /> Installed &amp; running standalone
                </p>
              ) : canInstall ? (
                <>
                  <p className="install-hint">
                    Install Tauche for offline access and a full-screen experience.
                  </p>
                  <button type="button" className="settings-save-btn" onClick={promptInstall}>
                    Install
                  </button>
                </>
              ) : isIos ? (
                <p className="install-hint">
                  On iOS: tap the Share icon in Safari, then "Add to Home Screen".
                </p>
              ) : (
                <p className="install-hint">
                  Already installed, or your browser doesn't support app installs.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Version & Updates */}
        <div className="settings-card about-card">
          <h3><Info size={18} /> About &amp; Updates</h3>
          <div className="version-grid">
            <div className="version-item">
              <span className="version-label">Version</span>
              <span className="version-value">{displayVersion(APP_VERSION) || "dev"}</span>
            </div>
            <div className="version-item">
              <span className="version-label">Commit</span>
              <span className="version-value version-value--mono" title={APP_COMMIT}>
                {shortCommit(APP_COMMIT)}
              </span>
            </div>
            <div className="version-item">
              <span className="version-label">Built</span>
              <span className="version-value">{formatBuildTime(APP_BUILD_TIME)}</span>
            </div>
            <div className="version-item">
              <span className="version-label">Server</span>
              <span
                className="version-value version-value--mono"
                title={serverInfo?.commit || serverInfo?.version || ""}
              >
                {serverInfo ? shortCommit(serverInfo.commit || serverInfo.version) : "—"}
              </span>
            </div>
          </div>

          <div className="update-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={checkForUpdates}
              disabled={updateStatus === "checking"}
            >
              <RefreshCw size={16} className={updateStatus === "checking" ? "update-spin" : ""} />
              {updateStatus === "checking" ? "Checking…" : "Check for updates"}
            </button>
            {updateStatus === "update" && (
              <button type="button" className="btn" onClick={applyUpdate}>
                <RotateCw size={16} /> Reload to update
              </button>
            )}
            <button type="button" className="btn" onClick={resetAppCache}>
              <Trash2 size={16} /> Reset cached app
            </button>
          </div>
          <p className="update-meta">
            Reset the cached app if Tauche stays on an old build, a page goes
            blank, or the map/globe does not load.
          </p>

          {updateMessage && (
            <p
              className={`update-status update-status--${updateStatus}`}
              role="status"
              aria-live="polite"
            >
              {updateMessage}
            </p>
          )}
          {lastChecked && (
            <p className="update-meta">
              Last checked {lastChecked.toLocaleTimeString(undefined, { timeStyle: "short" })}
            </p>
          )}
        </div>

        {/* API Keys Section */}
        <div className="settings-card api-keys-card">
          <h3><Key size={18} /> API Keys</h3>
          <p className="api-keys-description">
            Generate API keys to import dives into other applications. Keys expire after 365 days.
          </p>

          {/* New Key Display */}
          {newKeyValue && (
            <div className="new-key-display">
              <div className="new-key-header">
                <Check size={16} /> New API Key Generated
              </div>
              <p className="new-key-warning">
                Copy this key now. It will not be shown again.
              </p>
              <div className="new-key-value">
                <code>{showKeyValue ? newKeyValue : "••••••••••••••••••••••••••••••••••••••••••••••••"}</code>
                <button
                  type="button"
                  className="key-icon-btn"
                  onClick={() => setShowKeyValue(!showKeyValue)}
                  title={showKeyValue ? "Hide key" : "Show key"}
                >
                  {showKeyValue ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
                <button
                  type="button"
                  className="key-icon-btn"
                  onClick={() => handleCopyKey(newKeyValue)}
                  title="Copy to clipboard"
                >
                  {copiedKeyId === "new" ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>
            </div>
          )}

          {/* Generate New Key */}
          <form className="api-key-form" onSubmit={handleGenerateKey}>
            <input
              type="text"
              className="api-key-input"
              placeholder="Key name (e.g. Subsurface, DiveDesk...)"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              maxLength={100}
            />
            <button
              type="submit"
              className="api-key-generate-btn"
              disabled={apiKeyLoading || !newKeyName.trim()}
            >
              <Plus size={14} />
              {apiKeyLoading ? "Generating..." : "Generate"}
            </button>
          </form>
          {apiKeyError && <p className="api-key-error">{apiKeyError}</p>}

          {/* Existing Keys List */}
          {apiKeys.length > 0 && (
            <div className="api-keys-list">
              <div className="api-keys-list-header">
                <span>Name</span>
                <span>Created</span>
                <span>Last Used</span>
                <span>Expires</span>
                <span></span>
              </div>
              {apiKeys.map((key) => (
                <div key={key.id} className={`api-key-row ${!key.isActive ? "revoked" : ""} ${isExpired(key.expiresAt) ? "expired" : ""}`}>
                  <span className="api-key-name">{key.name}</span>
                  <span className="api-key-date">{formatDate(key.createdAt)}</span>
                  <span className="api-key-date">{formatDate(key.lastUsedAt)}</span>
                  <span className="api-key-date">{formatDate(key.expiresAt)}</span>
                  <span className="api-key-actions">
                    {key.isActive && !isExpired(key.expiresAt) && (
                      <button
                        className="key-revoke-btn"
                        onClick={() => handleRevokeKey(key.id)}
                        disabled={revokingKeyId === key.id}
                        title="Revoke key"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    {!key.isActive && <span className="key-status-badge revoked">Revoked</span>}
                    {key.isActive && isExpired(key.expiresAt) && <span className="key-status-badge expired">Expired</span>}
                  </span>
                </div>
              ))}
            </div>
          )}

          {apiKeys.length === 0 && (
            <p className="api-keys-empty">No API keys generated yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}
