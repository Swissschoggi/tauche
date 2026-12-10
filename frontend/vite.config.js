import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

function resolveCommit() {
  // Coolify: SOURCE_COMMIT (build arg when "Available during build").
  // Manual Docker builds: GIT_COMMIT. Local builds: ask git.
  const fromEnv = process.env.VITE_SOURCE_COMMIT || process.env.VITE_GIT_COMMIT
  if (fromEnv) return fromEnv
  try {
    return execSync('git rev-parse --short HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
    }).toString().trim()
  } catch {
    // .git is not copied into the Docker build context.
    return 'unknown'
  }
}

const appVersion = process.env.VITE_APP_VERSION || pkg.version || 'dev'
const appCommit = resolveCommit()
const appBuildTime = new Date().toISOString()

// https://vite.dev/config/
//
// Manifest colours mirror the "Abyssal Instrument" tokens in src/index.css:
//   --base: #07101f   --accent: #22d3ee
// Keep these in sync if the palette ever changes.
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_COMMIT__: JSON.stringify(appCommit),
    __APP_BUILD_TIME__: JSON.stringify(appBuildTime),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      // The app imports the virtual register module from PwaUpdateToast, so we
      // must not let the plugin inject another registration script (it would
      // also be blocked by the production CSP, which disallows inline scripts).
      injectRegister: false,
      // .json (not .webmanifest) so Spring's static handler serves it as
      // application/json; Spring has no built-in webmanifest MIME mapping.
      manifestFilename: 'manifest.json',
      includeAssets: ['favicon.svg', 'favicon.png', 'apple-touch-icon.png', 'icons.svg'],
      manifest: {
        name: 'Tauche — Dive Logbook',
        short_name: 'Tauche',
        description: 'Self-hosted dive logbook & telemetry analytics suite.',
        theme_color: '#07101f',
        background_color: '#07101f',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the built app shell so the SPA can boot offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
        // MapPage pulls in leaflet + three/react-globe.gl and is ~1.8MB on its
        // own — keep it out of the eager precache so install stays light. It is
        // still cached the first time it is loaded (see the script/style rule)
        // and therefore works offline afterwards.
        globIgnores: ['**/MapPage-*.js'],
        runtimeCaching: [
          {
            // Non-precached code-split chunks (e.g. MapPage). Stale-while-
            // revalidate so a first online visit is enough for offline use.
            urlPattern: ({ request, url }) =>
              url.origin === self.location.origin &&
              (request.destination === 'script' || request.destination === 'style'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'tauche-assets',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            // GET API responses only: try the network first, fall back to the
            // last successful response while offline. POST/PUT/DELETE are never
            // cached by Workbox (they bypass the router).
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            method: 'GET',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'tauche-api',
              networkTimeoutSeconds: 8,
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Dive images. Bounded on purpose so the cache cannot grow without
            // limit as users upload more photos; oldest entries are evicted.
            urlPattern: ({ url }) => url.pathname.startsWith('/uploads/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'tauche-uploads',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Satellite tiles used by the globe view (Esri World Imagery).
            // Free, no-key provider configured in MapPage.
            urlPattern: ({ url }) => /(^|\.)arcgisonline\.com$/.test(url.hostname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'tauche-map-tiles',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 14 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
})
