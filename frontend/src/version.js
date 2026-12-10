export const APP_VERSION = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev"
export const APP_COMMIT = typeof __APP_COMMIT__ !== "undefined" ? __APP_COMMIT__ : "unknown"
export const APP_BUILD_TIME = typeof __APP_BUILD_TIME__ !== "undefined" ? __APP_BUILD_TIME__ : "unknown"

export function shortCommit(value) {
  if (!value || value === "unknown") return "unknown"
  return value.length > 7 ? value.slice(0, 7) : value
}

export function displayVersion(value) {
  if (!value) return null
  return ["0.0.0", "dev", "unknown", "null"].includes(String(value).trim().toLowerCase())
    ? null
    : value
}

export function formatBuildTime(value) {
  if (!value || value === "unknown") return "unknown"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
}
