import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

const [websiteConfig, adminConfig, serviceWorker, offlineFallback, manifest, apiBootstrap] =
  await Promise.all([
    read('apps/website/next.config.mjs'),
    read('apps/admin/next.config.mjs'),
    read('apps/website/public/sw.js'),
    read('apps/website/public/offline.html'),
    read('apps/website/app/manifest.ts'),
    read('apps/api/src/main.ts'),
  ]);

for (const [name, config] of [
  ['website', websiteConfig],
  ['admin', adminConfig],
]) {
  for (const requiredHeader of [
    'Content-Security-Policy',
    'X-Content-Type-Options',
    'X-Frame-Options',
    "frame-ancestors 'none'",
  ]) {
    assert.ok(
      config.includes(requiredHeader),
      `${name} security config is missing ${requiredHeader}`,
    );
  }
}

for (const assetPath of ['/images/launch/:path*', '/icons/:path*']) {
  assert.ok(websiteConfig.includes(assetPath), `Website cache policy is missing ${assetPath}`);
}
assert.ok(
  websiteConfig.includes("value: 'public, max-age=31536000, immutable'"),
  'Versioned public launch assets must use immutable caching',
);

assert.ok(serviceWorker.includes("const OFFLINE_URL = '/offline.html'"));
assert.ok(serviceWorker.includes("const CACHE_PREFIX = 'learnbox-public-shell-'"));
assert.ok(
  serviceWorker.includes('name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME'),
  'service worker must only remove LearnBox-owned cache versions',
);
assert.ok(serviceWorker.includes("'/images/bobo/recovery-v2.png'"));
assert.ok(serviceWorker.includes("'/fonts/IRANSansX-Regular.woff2'"));
assert.ok(serviceWorker.includes("event.request.method !== 'GET'"));
assert.ok(serviceWorker.includes("!requestUrl.pathname.startsWith('/api/')"));
assert.ok(serviceWorker.includes("!event.request.headers.has('Authorization')"));
assert.ok(serviceWorker.includes("requestUrl.pathname.startsWith('/_next/static/')"));
assert.ok(serviceWorker.includes('cache.put(event.request, response.clone())'));
assert.ok(
  serviceWorker.includes('const cache = await caches.open(CACHE_NAME)'),
  'offline reads must use the current named public-shell cache',
);
assert.ok(serviceWorker.includes('cache.match(event.request)'));
assert.ok(
  !serviceWorker.includes('caches.match('),
  'unscoped CacheStorage reads can expose protected bytes left in unrelated/legacy caches',
);
const publicReadGuard = serviceWorker.indexOf('if (!isPublicShellRequest) return;');
assert.ok(
  publicReadGuard >= 0 && publicReadGuard < serviceWorker.indexOf('event.respondWith('),
  'non-public requests must bypass all service-worker cache/network interception',
);
assert.ok(!serviceWorker.includes('localStorage'), 'service worker must not cache learner state');
assert.ok(
  serviceWorker.includes("!event.request.headers.has('Authorization')"),
  'service worker must not cache credentialed requests',
);
assert.ok(offlineFallback.includes('/images/bobo/recovery-v2.png'));
assert.ok(offlineFallback.includes('IRANSansX LearnBox'));
assert.ok(manifest.includes("display: 'standalone'"));
assert.ok(manifest.includes("start_url: '/'"));
assert.ok(apiBootstrap.includes("response.setHeader('X-Content-Type-Options', 'nosniff')"));
assert.ok(apiBootstrap.includes("process.env.NODE_ENV === 'production'"));

console.log('Validated web security and PWA boundaries.');
