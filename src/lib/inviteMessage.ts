/**
 * Invitation copy for Mesta Chat.
 *
 * Every claim here is backed by something the app actually does: messages and
 * media are encrypted on-device with a per-conversation key, calls are
 * peer-to-peer, Movements are 24-hour posts, discovery is username-based, and
 * there is no advertising code in the product. Nothing is claimed about phone
 * numbers, email requirements or absolute security.
 */

export type InviteChannel = 'whatsapp' | 'telegram' | 'sms' | 'email' | 'native';

export interface InviteContent {
  subject: string;
  headline: string;
  tagline: string;
  body: string;
  link: string;
  plain: string;
}

const HEADLINE = 'Real Privacy. Meaningful Connections. Welcome to Mesta Chat.';
const TAGLINE = 'Your conversations deserve privacy. Your connections deserve freedom.';

const FEATURES = [
  'End-to-end encrypted messaging — your messages are locked on your device, not on a server.',
  'Private text and media sharing, with per-conversation encryption keys.',
  'Audio and video calling built in.',
  'Movements — a custom way to share a moment that disappears after 24 hours.',
  'Find people by username, without exposing your contact list.',
  'Privacy and security controls you actually control.',
  'No advertisements. Ever.',
];

export function buildInvite(senderName: string, link: string): InviteContent {
  const name = senderName.trim() || 'A friend';
  const body = FEATURES.map((line) => `• ${line}`).join('\n');

  const plain = [
    HEADLINE,
    '',
    TAGLINE,
    '',
    `${name} invited you to Mesta Chat.`,
    '',
    body,
    '',
    `Join here: ${link}`,
  ].join('\n');

  return {
    subject: `${name} invited you to Mesta Chat`,
    headline: HEADLINE,
    tagline: TAGLINE,
    body,
    link,
    plain,
  };
}

/** Channel-specific formatting. Each returns a URL or a payload for the caller. */
export function shareTarget(channel: InviteChannel, invite: InviteContent): string {
  const text = encodeURIComponent(invite.plain);
  switch (channel) {
    case 'whatsapp':
      return `https://wa.me/?text=${text}`;
    case 'telegram':
      return `https://t.me/share/url?url=${encodeURIComponent(invite.link)}&text=${text}`;
    case 'sms':
      return `sms:?&body=${text}`;
    case 'email':
      return `mailto:?subject=${encodeURIComponent(invite.subject)}&body=${text}`;
    default:
      return invite.link;
  }
}

export async function copyInvite(invite: InviteContent): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(invite.plain);
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens the native share sheet when the platform supports it, otherwise falls
 * back to copying the invitation to the clipboard.
 */
export async function shareInvite(
  invite: InviteContent,
): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: invite.subject,
        text: invite.plain,
        url: invite.link,
      });
      return 'shared';
    } catch (error) {
      // A user cancelling the sheet is not a failure worth reporting.
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared';
    }
  }
  return (await copyInvite(invite)) ? 'copied' : 'failed';
}
