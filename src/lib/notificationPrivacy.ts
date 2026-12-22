/**
 * Notification privacy rules shared by the app and its tests.
 *
 * The authoritative redaction happens twice: in the push-send Edge Function
 * before the payload is built, and again in the service worker before the
 * notification is shown. These constants keep the copy identical in both.
 */

export const LOCKED_NOTIFICATION_TITLE = 'New message received';
export const LOCKED_NOTIFICATION_BODY = 'Please unlock to see';

/** Categories whose content must never appear while App Lock is active. */
export const MESSAGE_CATEGORIES = ['messages', 'media', 'voice', 'groups'] as const;

export type MessageCategory = (typeof MESSAGE_CATEGORIES)[number];

export function isMessageCategory(category: string): boolean {
  return (MESSAGE_CATEGORIES as readonly string[]).includes(category);
}

export interface NotificationCopy {
  title: string;
  body: string;
}

/**
 * Returns the copy that may be shown for a notification. When the account has
 * App Lock configured, message categories collapse to the fixed privacy copy
 * regardless of the user's preview preference.
 */
export function resolveNotificationCopy(
  copy: NotificationCopy,
  category: string,
  appLockEnabled: boolean,
): NotificationCopy & { redacted: boolean } {
  if (appLockEnabled && isMessageCategory(category)) {
    return {
      title: LOCKED_NOTIFICATION_TITLE,
      body: LOCKED_NOTIFICATION_BODY,
      redacted: true,
    };
  }
  return { ...copy, redacted: false };
}
