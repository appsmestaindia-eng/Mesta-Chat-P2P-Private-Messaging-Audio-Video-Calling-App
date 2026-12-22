/**
 * Link detection and safety classification.
 *
 * Everything here runs on the device. No URL is sent anywhere to be classified,
 * which keeps link handling consistent with the privacy defaults: a message body
 * never leaves the device just because it happens to contain a URL.
 */

export type LinkRisk = 'unknown' | 'suspicious' | 'dangerous';

export interface DetectedLink {
  /** The exact substring found in the message. */
  raw: string;
  /** Normalised absolute URL, safe to put in an href. */
  href: string;
  /** Hostname as the browser will resolve it (punycode preserved). */
  host: string;
  /** Human-readable domain, punycode decoded where possible. */
  displayDomain: string;
  /** True when the URL uses plain http. */
  insecure: boolean;
  risk: LinkRisk;
  /** Short machine-readable reasons, shown in the warning dialog. */
  reasons: string[];
}

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

/** Schemes that must never become a clickable link. */
const BLOCKED_SCHEME = /^(javascript|data|file|vbscript|blob|about|chrome|jar|view-source):/i;

const SHORTENERS = new Set([
  'bit.ly', 'bitly.com', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd',
  'buff.ly', 'rebrand.ly', 'cutt.ly', 'shorturl.at', 'rb.gy', 'tiny.cc',
  'lnkd.in', 't.ly', 's.id', 'v.gd', 'clck.ru', 'short.gy', 'bl.ink',
]);

/** Hosts that are almost always credential-harvesting bait when seen in chat. */
const PHISHING_KEYWORDS = [
  'login-verify', 'account-verify', 'secure-update', 'verify-account',
  'signin-confirm', 'password-reset', 'wallet-connect', 'airdrop-claim',
  'free-gift', 'claim-reward', 'unlock-account',
];

const SUSPICIOUS_TLDS = new Set([
  'zip', 'mov', 'tk', 'ml', 'ga', 'cf', 'gq', 'work', 'click', 'link',
  'top', 'xin', 'country', 'kim', 'loan', 'download',
]);

/**
 * Cyrillic and Greek letters that render identically to Latin ones.
 * A domain mixing these with Latin is a homograph attack.
 */
const CONFUSABLE = /[\u0400-\u04FF\u0370-\u03FF]/;

const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;

/** Trailing punctuation that belongs to the sentence, not the URL. */
function trimTrailing(raw: string): string {
  let out = raw;
  while (out.length > 0) {
    const last = out[out.length - 1];
    if ('.,;:!?)]}\'"'.includes(last)) {
      // Keep a closing paren if the URL opened one, e.g. wikipedia links.
      if (last === ')' && (out.match(/\(/g)?.length ?? 0) >= (out.match(/\)/g)?.length ?? 0)) break;
      out = out.slice(0, -1);
      continue;
    }
    break;
  }
  return out;
}

function decodePunycode(host: string): string {
  try {
    // URL already exposes the unicode form via hostname for IDN input.
    return new URL(`https://${host}`).hostname;
  } catch {
    return host;
  }
}

function classify(href: string, host: string): { risk: LinkRisk; reasons: string[] } {
  const reasons: string[] = [];
  let risk: LinkRisk = 'unknown';

  const url = new URL(href);

  if (url.protocol === 'http:') {
    reasons.push('Uses an unencrypted HTTP connection');
    risk = 'suspicious';
  }

  if (host.startsWith('xn--') || host.includes('.xn--')) {
    reasons.push('Domain uses punycode encoding, which can disguise lookalike characters');
    risk = 'suspicious';
  }

  if (CONFUSABLE.test(host)) {
    reasons.push('Domain mixes scripts (e.g. Cyrillic letters that look Latin)');
    risk = 'suspicious';
  }

  const bare = host.replace(/^www\./, '');
  if (SHORTENERS.has(bare)) {
    reasons.push('Shortened link — the real destination is hidden until you open it');
    risk = 'suspicious';
  }

  const tld = bare.split('.').pop() ?? '';
  if (SUSPICIOUS_TLDS.has(tld)) {
    reasons.push(`Unusual top-level domain ".${tld}" frequently used for abuse`);
    risk = 'suspicious';
  }

  const lower = href.toLowerCase();
  if (PHISHING_KEYWORDS.some((k) => lower.includes(k))) {
    reasons.push('URL contains wording typical of credential phishing');
    risk = 'dangerous';
  }

  // user@host — the visible part before @ is not the real destination.
  if (url.username || url.password) {
    reasons.push('URL embeds credentials before the host, hiding the real destination');
    risk = 'dangerous';
  }

  // A raw IP address instead of a domain name.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    reasons.push('Links directly to an IP address rather than a named website');
    risk = 'suspicious';
  }

  return { risk, reasons };
}

/**
 * Extract every safe link from a message body.
 * Dangerous schemes are dropped entirely — they never reach the DOM as an href.
 */
export function detectLinks(text: string): DetectedLink[] {
  const found: DetectedLink[] = [];
  const seen = new Set<string>();

  for (const match of text.matchAll(URL_PATTERN)) {
    const raw = trimTrailing(match[0]);
    if (!raw || seen.has(raw)) continue;

    if (BLOCKED_SCHEME.test(raw)) continue;

    const candidate = raw.startsWith('www.') ? `https://${raw}` : raw;

    let url: URL;
    try {
      url = new URL(candidate);
    } catch {
      continue;
    }

    if (!ALLOWED_PROTOCOLS.has(url.protocol)) continue;
    if (!url.hostname.includes('.')) continue;

    seen.add(raw);

    const host = url.hostname;
    const { risk, reasons } = classify(url.href, host);

    found.push({
      raw,
      href: url.href,
      host,
      displayDomain: decodePunycode(host),
      insecure: url.protocol === 'http:',
      risk,
      reasons,
    });
  }

  return found;
}

/** True when the whole message is a single link (used to decide preview layout). */
export function isSingleLink(text: string): boolean {
  const links = detectLinks(text);
  if (links.length !== 1) return false;
  return text.trim() === links[0].raw;
}

/**
 * YouTube video id, if the link is a YouTube watch/short URL.
 * Used to build a thumbnail without calling any third-party API.
 */
export function youtubeId(href: string): string | null {
  try {
    const url = new URL(href);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = url.pathname.slice(1);
      return /^[\w-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const shorts = url.pathname.match(/^\/shorts\/([\w-]{11})/);
      if (shorts) return shorts[1];
    }
    return null;
  } catch {
    return null;
  }
}
