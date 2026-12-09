import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

function offlineShell(): Plugin {
  return {
    name: 'flipos-offline-shell',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const files = ['index.html', 'app.webmanifest', 'icon-192.png', 'icon-512.png', ...Object.keys(bundle)].sort()
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `
const files = ${JSON.stringify(files)};
const base = self.registration.scope;
const prefix = 'flipos-shell-';
const cacheName = prefix + files.join('|');
const index = new URL('index.html', base).href;
const urls = [...new Set(files.map((file) => new URL(file, base).href))];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll(urls.map((url) => new Request(url, { cache: 'reload', redirect: 'error' })))));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith(prefix) && key !== cacheName).map((key) => caches.delete(key))
  )));
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.open(cacheName)).match(index, { ignoreVary: true })));
  } else if (urls.includes(url.href)) {
    event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(url.href, { ignoreVary: true })) ?? fetch(request)));
  }
});
`,
      })
    },
  }
}

export default defineConfig({
  plugins: [tailwindcss(), offlineShell()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'motion', test: /node_modules[\\/](?:motion|framer-motion|motion-dom|motion-utils)[\\/]/ }],
        },
      },
    },
  },
})
