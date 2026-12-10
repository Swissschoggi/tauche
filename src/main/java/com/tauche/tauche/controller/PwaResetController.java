package com.tauche.tauche.controller;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * One-time PWA recovery page.
 *
 * A stale service worker can keep serving an old app shell even after a new
 * deployment. Normal app URLs are intercepted by the worker's navigation
 * fallback, but {@code /api/**} is on that fallback's denylist, so this page is
 * always fetched from the network. Its external script unregisters the worker,
 * clears Cache Storage and reloads into the fresh build.
 *
 * No user data is touched; it only affects the visiting browser.
 */
@RestController
public class PwaResetController {

    @GetMapping(value = "/api/reset", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> resetPage() {
        String html = """
                <!doctype html>
                <html lang="en">
                <head>
                  <meta charset="utf-8">
                  <meta name="viewport" content="width=device-width, initial-scale=1">
                  <title>Reset Tauche cache</title>
                </head>
                <body style="font-family: system-ui, sans-serif; max-width: 40rem; margin: 3rem auto; padding: 0 1.25rem; line-height: 1.5;">
                  <h1>Resetting Tauche…</h1>
                  <p>Clearing the cached app shell and service worker, then reloading the current build.</p>
                  <noscript>Enable JavaScript to clear the cache and reload.</noscript>
                  <script src="/api/reset.js"></script>
                </body>
                </html>
                """;
        return ResponseEntity.ok().contentType(MediaType.TEXT_HTML).body(html);
    }

    @GetMapping(value = "/api/reset.js", produces = "text/javascript")
    public ResponseEntity<String> resetScript() {
        String script = """
                (async function () {
                  try {
                    if ('serviceWorker' in navigator) {
                      var regs = await navigator.serviceWorker.getRegistrations();
                      await Promise.all(regs.map(function (r) { return r.unregister(); }));
                    }
                  } catch (e) { console.warn('service worker reset failed', e); }
                  try {
                    if (window.caches) {
                      var keys = await caches.keys();
                      await Promise.all(keys.map(function (k) { return caches.delete(k); }));
                    }
                  } catch (e) { console.warn('cache clear failed', e); }
                  window.location.replace('/');
                })();
                """;
        return ResponseEntity.ok().contentType(MediaType.valueOf("text/javascript")).body(script);
    }
}
