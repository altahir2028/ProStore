/*
 * Service worker: makes the store installable and usable offline.
 * Bump VERSION whenever you deploy changes so users receive the new files.
 */
const VERSION = 'v2-checkout';
const SHELL_CACHE = `shopzone-shell-${VERSION}`;
const IMAGE_CACHE = `shopzone-images-${VERSION}`;
const MAX_IMAGES = 120;
const SHELL = [
  "./",
  "admin.html",
  "cart.html",
  "checkout.html",
  "index.html",
  "login.html",
  "orders.html",
  "product-details.html",
  "products.html",
  "profile.html",
  "register.html",
  "wishlist.html",
  "manifest.webmanifest",
  "css/main.css",
  "js/admin.js",
  "js/api.js",
  "js/auth.js",
  "js/cart-store.js",
  "js/cart.js",
  "js/checkout.js",
  "js/home.js",
  "js/local-api.js",
  "js/main.js",
  "js/orders.js",
  "js/product-details.js",
  "js/products.js",
  "js/profile.js",
  "js/seed-data.js",
  "js/wishlist.js",
  "images/apple-touch-icon.png",
  "images/favicon.svg",
  "images/icon-192.png",
  "images/icon-512.png",
  "images/icon-maskable-512.png"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url)))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== IMAGE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

// Pages are cached by path only, so product-details.html?id=a and ?id=b share one entry.
const keyFor = (request) => {
  const url = new URL(request.url);
  return request.destination === 'document' || request.mode === 'navigate' ? url.origin + url.pathname : request;
};

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await withTimeout(fetch(request), 4000);
    if (response.ok) cache.put(keyFor(request), response.clone());
    return response;
  } catch (err) {
    const hit = await cache.match(keyFor(request));
    if (hit) return hit;
    if (request.mode === 'navigate') {
      const home = await cache.match(new URL('index.html', self.registration.scope).href);
      if (home) return home;
    }
    return Response.error();
  }
}

async function imageCacheFirst(request) {
  const cache = await caches.open(IMAGE_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  try {
    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') {
      cache.put(request, response.clone());
      const keys = await cache.keys();
      if (keys.length > MAX_IMAGES) await cache.delete(keys[0]); // drop the oldest
    }
    return response;
  } catch (err) {
    return Response.error(); // the page swaps in its own placeholder image
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.destination === 'image') {
    event.respondWith(imageCacheFirst(request));
  } else if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(request));
  }
});
