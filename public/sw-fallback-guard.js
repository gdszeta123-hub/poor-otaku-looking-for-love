/* eslint-disable no-restricted-globals */
/**
 * Secondary App Shell & Offline Fallback Guard imported by Workbox SW.
 * Guarantees that even on sudden network drops or first-time offline transitions,
 * navigation requests always resolve to a cached App Shell (/index.html or /offline.html)
 * instead of a browser error or white screen.
 */
(function () {
  var FALLBACK_CACHE = 'tongpin-app-shell-fallback-v1';
  var SHELL_URLS = ['/index.html', '/offline.html'];

  self.addEventListener('install', function (event) {
    event.waitUntil(
      caches
        .open(FALLBACK_CACHE)
        .then(function (cache) {
          return Promise.allSettled(
            SHELL_URLS.map(function (url) {
              return fetch(new Request(url, { cache: 'reload' }))
                .then(function (resp) {
                  if (resp && resp.ok) {
                    return cache.put(url, resp);
                  }
                })
                .catch(function () {
                  // Ignore if offline during install; Workbox precache still applies
                });
            })
          );
        })
        .catch(function () {})
    );
  });

  self.addEventListener('activate', function (event) {
    event.waitUntil(
      caches
        .keys()
        .then(function (keys) {
          return Promise.all(
            keys
              .filter(function (k) {
                return k.indexOf('tongpin-app-shell-fallback-') === 0 && k !== FALLBACK_CACHE;
              })
              .map(function (k) {
                return caches.delete(k);
              })
          );
        })
        .catch(function () {})
    );
  });

  self.addEventListener('fetch', function (event) {
    var req = event.request;
    if (!req || req.mode !== 'navigate') return;

    var url;
    try {
      url = new URL(req.url);
    } catch (_e) {
      return;
    }

    if (url.origin !== self.location.origin) return;
    if (url.pathname.indexOf('/api/') === 0) return;

    // Network-with-fast-timeout strategy for HTML navigation, falling back smoothly
    // to precached /index.html (pre-rendered App Shell) and finally /offline.html.
    event.respondWith(
      (function () {
        var networkPromise = fetch(req)
          .then(function (response) {
            if (response && response.ok) {
              var clone = response.clone();
              caches
                .open(FALLBACK_CACHE)
                .then(function (cache) {
                  return cache.put('/index.html', clone);
                })
                .catch(function () {});
              return response;
            }
            return Promise.reject(new Error('non-ok-navigation'));
          });

        var timeoutPromise = new Promise(function (_resolve, reject) {
          setTimeout(function () {
            reject(new Error('navigation-timeout'));
          }, 3000);
        });

        return Promise.race([networkPromise, timeoutPromise]).catch(function () {
          return caches
            .match('/index.html', { ignoreSearch: true })
            .then(function (shellMatch) {
              if (shellMatch) return shellMatch;
              return caches.open(FALLBACK_CACHE).then(function (cache) {
                return cache.match('/index.html').then(function (fallbackIndex) {
                  if (fallbackIndex) return fallbackIndex;
                  return cache.match('/offline.html');
                });
              });
            })
            .then(function (resolved) {
              if (resolved) return resolved;
              return caches.match('/offline.html');
            })
            .then(function (finalResp) {
              if (finalResp) return finalResp;
              return new Response(
                '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>同频演练室 — 离线模式</title><body style="font-family:sans-serif;background:#F7F8FA;color:#111827;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;"><div style="max-width:380px;background:#fff;border:1px solid #E4E7EC;border-radius:14px;padding:20px;text-align:center"><h2 style="margin:0 0 8px;font-size:17px">当前网络不可用</h2><p style="margin:0 0 16px;font-size:13px;color:#475569">请恢复网络后点击刷新，本地保存的演练数据不会丢失。</p><button onclick="location.reload()" style="background:#2554C7;color:#fff;border:none;border-radius:8px;padding:10px 18px;font-size:13px;cursor:pointer">重新加载</button></div></body></html>',
                { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
              );
            });
        });
      })()
    );
  });
})();
