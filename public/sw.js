/* Mesta Chat service worker — app shell caching only.
 * Supabase, storage and any cross-origin request always go straight to the network
 * so encrypted payloads are never written into a cache. */

const CACHE = 'mesta-shell-v23';
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

/** Stores a page together with the scripts and styles it needs to start offline. */
async function cacheShell(response) {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
  await Promise.all(
    assets.map(async (asset) => {
      if (!(await cache.match(asset))) await cache.add(asset);
    }),
  );
  // Saved last: a cached page must never point at files that are not there.
  await cache.put('/index.html', response);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(SHELL.map((path) => cache.add(path).catch(() => undefined)));
      const page = await fetch('/index.html', { cache: 'no-store' });
      if (page.ok) await cacheShell(page);
    })()
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

/* ---------------------------------------------------------------- share target
 * Android delivers a share as a POST to /share-target. The files are held in
 * IndexedDB (never the Cache API — shared content is plaintext until the page
 * encrypts it) and the browser is redirected to the share screen with an id. */

const SHARE_DB = 'mesta-share';
const SHARE_STORE = 'pending';
const SHARE_TTL_MS = 60 * 60 * 1000;

function openShareDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SHARE_STORE)) {
        db.createObjectStore(SHARE_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function stashShare(files, fields) {
  const db = await openShareDb();
  const id = crypto.randomUUID();
  const records = files.map((file) => ({
    name: file.name,
    type: file.type,
    size: file.size,
    blob: file,
  }));
  await new Promise((resolve, reject) => {
    const tx = db.transaction(SHARE_STORE, 'readwrite');
    tx.objectStore(SHARE_STORE).put({ id, files: records, fields, createdAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return id;
}

async function handleShareTarget(request) {
  try {
    const form = await request.formData();
    const files = form
      .getAll('files')
      .filter((entry) => entry && typeof entry === 'object' && typeof entry.size === 'number');
    const fields = {
      title: String(form.get('title') || ''),
      text: String(form.get('text') || ''),
      url: String(form.get('url') || ''),
    };
    const id = await stashShare(files, fields);
    return Response.redirect(`/app/share?id=${encodeURIComponent(id)}`, 303);
  } catch {
    return Response.redirect('/app/share?error=1', 303);
  }
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.origin === self.location.origin && url.pathname === '/share-target') {
    event.respondWith(handleShareTarget(event.request));
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/rest/') || url.pathname.startsWith('/auth/')) return;

  if (request.mode === 'navigate') {
    const network = fetch(request);
    // Cloned before the page starts reading the body.
    const copy = network.then((response) => response.clone());
    event.respondWith(
      network.catch(() => caches.match('/index.html', { ignoreVary: true }).then((hit) => hit || Response.error())),
    );
    // Follow each new deployment so the offline copy matches its assets.
    event.waitUntil(
      copy
        .then((response) =>
          response.ok && (response.headers.get('content-type') || '').includes('text/html')
            ? cacheShell(response)
            : undefined,
        )
        .catch(() => undefined),
    );
    return;
  }

  event.respondWith(
    // Vary is ignored: module scripts send an Origin header the precache did not.
    caches.match(request, { ignoreVary: true }).then((hit) => {
      if (hit) return hit;
      return fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => Response.error());
    }),
  );
});

// ------------------------------------------------- close a deleted message
// A message deleted for everyone must not stay on the lock screen with its
// original text. The page asks the worker to close the matching notification.
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type !== 'mesta:close-notification') return;
  event.waitUntil(
    (async () => {
      const all = await self.registration.getNotifications();
      for (const notification of all) {
        if (data.messageId && notification.data?.messageId === data.messageId) {
          notification.close();
        }
      }
    })(),
  );
});

// ---------------------------------------------------------------- web push
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }

  event.waitUntil(
    (async () => {
      // A call that was answered, declined or cancelled sends a dismissal so
      // the ringing alert never outlives the call.
      if (data.type === 'dismiss' && data.tag) {
        const stale = await self.registration.getNotifications({ tag: data.tag });
        for (const notification of stale) notification.close();
        return;
      }

      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });

      // Every event carries its own tag, so the operating system stacks them
      // instead of replacing the previous alert. renotify makes each one buzz
      // even when a notification with that tag is already on screen.
      const tag = data.tag || `mesta:${Date.now()}`;
      const isCall = data.category === 'audio_calls' || data.category === 'video_calls';
      const silent = Boolean(data.silent);

      // App Lock redaction, enforced again here. The server already strips the
      // content before dispatch; this guard means a stale or malformed payload
      // still cannot put a message on the lock screen.
      const redacted = data.redacted === true;
      const title = redacted ? 'New message received' : data.title || 'Mesta Chat';
      const body = redacted ? 'Please unlock to see' : data.body || 'You have a new notification';

      // Several missed calls from one person share an alert that counts them.
      let missed = 0;
      let text = body;
      if (tag.startsWith('missed:') && !redacted) {
        const [shown] = await self.registration.getNotifications({ tag });
        missed = ((shown && shown.data && shown.data.missed) || 0) + 1;
        text = missed === 1 ? `You got a missed call from ${title}` : `You got ${missed} missed calls from ${title}`;
      }

      const options = {
        body: text,
        tag,
        renotify: data.renotify !== false,
        silent,
        vibrate: silent ? undefined : isCall ? [400, 200, 400, 200, 400] : [120, 80, 120],
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        requireInteraction: Boolean(data.requireInteraction),
        visibility: redacted ? 'private' : data.visibility || 'public',
        timestamp: Date.now(),
        dir: 'auto',
        actions: redacted ? [] : Array.isArray(data.actions) ? data.actions : [],
        data: {
          url: data.url || '/app',
          tag,
          missed,
          eventId: data.eventId || null,
          category: data.category || 'messages',
          callId: data.callId || null,
          conversationId: data.conversationId || null,
          messageId: data.messageId || null,
        },
      };

      await self.registration.showNotification(title, options);

      for (const client of clients) {
        client.postMessage({
          type: 'mesta:push',
          category: data.category || 'messages',
          conversationId: data.conversationId || null,
          messageId: data.messageId || null,
          storyId: data.storyId || null,
          callId: data.callId || null,
          eventId: data.eventId || null,
          silent: Boolean(data.silent),
          soundId: data.soundId || null,
        });
      }
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  const action = event.action;
  event.notification.close();

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });

      // Inline reply. event.reply is specified but not implemented by any
      // shipping browser for web push — Chrome on Android, Safari and Firefox
      // all leave it undefined. The branch is kept because it is the correct
      // implementation and costs nothing; today every platform falls through to
      // the composer fallback below, which opens the chat with the input focused.
      //
      // The Service Worker deliberately does NOT encrypt. Conversation keys live in
      // the page's WebCrypto context and must never be handed to the SW, so the text
      // is passed to a live client which encrypts and sends it.
      if (action === 'reply' && typeof event.reply === 'string') {
        const text = event.reply.trim();
        if (!text) return undefined;

        const target =
          windows.find((client) => client.visibilityState === 'visible') || windows[0];

        if (target) {
          target.postMessage({
            type: 'mesta:notification-reply',
            conversationId: data.conversationId || null,
            messageId: data.messageId || null,
            eventId: data.eventId || null,
            text,
          });
          if ('focus' in target) await target.focus();
          return undefined;
        }

        // No page is alive to encrypt with. Opening the conversation is the only
        // safe option: queueing the plaintext here would put message content at
        // rest outside the E2EE boundary.
        return self.clients.openWindow(data.url || '/app');
      }

      // Accept / Reject belongs to the app, which owns the WebRTC session.
      // Navigating to a URL would throw the call away.
      if (action === 'accept' || action === 'reject') {
        for (const client of windows) {
          client.postMessage({
            type: 'mesta:call-action',
            action,
            callId: data.callId,
            conversationId: data.conversationId || null,
            category: data.category || null,
            // Group and 1:1 call pushes both carry a conversationId; only the
            // tag tells them apart.
            isGroup: String(data.tag || '').startsWith('groupcall:'),
          });
        }
        if (windows.length) {
          const target = windows.find((client) => client.visibilityState === 'visible') || windows[0];
          if ('focus' in target) await target.focus();
          return undefined;
        }
        // No page is alive to receive a message, so the choice travels in the URL.
        const query = new URLSearchParams({
          callAction: action,
          callId: data.callId || '',
          conversationId: data.conversationId || '',
          isGroup: String(String(data.tag || '').startsWith('groupcall:')),
        });
        return self.clients.openWindow(`/app/calls?${query}`);
      }

      const target = data.url || '/app';
      for (const client of windows) {
        if ('focus' in client) {
          if ('navigate' in client) await client.navigate(target);
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});

// Dismissing a notification from the tray is a real read signal for the
// in-app centre, so the two stay in step.
self.addEventListener('notificationclose', (event) => {
  const data = event.notification.data || {};
  if (!data.eventId) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        client.postMessage({ type: 'mesta:notification-dismissed', eventId: data.eventId });
      }
    })(),
  );
});
