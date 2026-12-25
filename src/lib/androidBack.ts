/** What Android's back button does on the current screen. */
export type BackStep = 'handled' | 'leave' | { to: string } | 'previous';

const OPEN_LAYERS = [
  '[role="dialog"][data-state="open"]',
  '[role="alertdialog"][data-state="open"]',
  '[role="menu"][data-state="open"]',
  '[role="listbox"][data-state="open"]',
  '[aria-modal="true"]',
].join(',');

/** Closes the open dialog, menu or viewer, the way Escape does. */
function closeTopLayer(): boolean {
  if (!document.querySelector(OPEN_LAYERS)) return false;
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }),
  );
  return true;
}

export function backStep(pathname: string, canGoBack: boolean): BackStep {
  // Nothing behind the lock screen may change.
  if (document.querySelector('[data-app-lock]')) return 'leave';
  // Anything that covers the page answers first: a call, message selection.
  if (!window.dispatchEvent(new CustomEvent('mesta:back', { cancelable: true }))) return 'handled';
  if (closeTopLayer()) return 'handled';

  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/' || path === '/app' || path === '/login') return 'leave';
  // A chat always returns to the chat list, however it was opened.
  if (/^\/app\/chats?\/[^/]+$/.test(path)) return { to: '/app' };
  // The main tabs return to the chat list as well.
  if (/^\/app\/(calls|movements|find|settings|profile)$/.test(path)) return { to: '/app' };
  if (canGoBack) return 'previous';
  const chat = /^(\/app\/chats\/[^/]+)\/[^/]+$/.exec(path);
  if (chat) return { to: chat[1] };
  return { to: path.startsWith('/app') || path.startsWith('/admin') ? '/app' : '/login' };
}
