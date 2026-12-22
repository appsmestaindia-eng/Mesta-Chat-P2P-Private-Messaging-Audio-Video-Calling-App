/**
 * Original Mesta landing illustrations.
 * Hand-built SVG so they stay crisp at any size, follow the theme tokens
 * (purple accent in light and dark mode) and ship with zero external assets.
 */

const ACCENT = 'hsl(var(--accent))';
const INK = 'hsl(var(--primary))';
const PAPER = 'hsl(var(--background))';
const MUTED = 'hsl(var(--muted-foreground))';

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg
      viewBox="0 0 400 300"
      role="img"
      aria-label={label}
      className="h-full w-full"
      preserveAspectRatio="xMidYMid slice"
    >
      {children}
    </svg>
  );
}

/** Two devices exchanging a sealed envelope of light. */
export function E2eeVisual() {
  return (
    <Frame label="Two devices exchanging an end-to-end encrypted message">
      <defs>
        <linearGradient id="e2ee-glow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={ACCENT} stopOpacity="0.95" />
          <stop offset="100%" stopColor={ACCENT} stopOpacity="0.35" />
        </linearGradient>
        <radialGradient id="e2ee-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={ACCENT} stopOpacity="0.35" />
          <stop offset="100%" stopColor={ACCENT} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill={INK} />
      <circle cx="200" cy="150" r="120" fill="url(#e2ee-halo)" />

      <g opacity="0.9">
        <rect x="42" y="72" width="86" height="156" rx="14" fill="none" stroke={PAPER} strokeOpacity="0.35" strokeWidth="2" />
        <rect x="54" y="92" width="62" height="10" rx="5" fill={PAPER} fillOpacity="0.25" />
        <rect x="54" y="110" width="44" height="10" rx="5" fill={PAPER} fillOpacity="0.15" />
        <rect x="54" y="128" width="52" height="10" rx="5" fill={PAPER} fillOpacity="0.15" />
      </g>

      <g opacity="0.9">
        <rect x="272" y="72" width="86" height="156" rx="14" fill="none" stroke={PAPER} strokeOpacity="0.35" strokeWidth="2" />
        <rect x="284" y="92" width="62" height="10" rx="5" fill={PAPER} fillOpacity="0.25" />
        <rect x="284" y="110" width="44" height="10" rx="5" fill={PAPER} fillOpacity="0.15" />
        <rect x="284" y="128" width="52" height="10" rx="5" fill={PAPER} fillOpacity="0.15" />
      </g>

      <path d="M128 150 H272" stroke={ACCENT} strokeWidth="2" strokeDasharray="6 8" strokeOpacity="0.7" />

      <g>
        <rect x="158" y="118" width="84" height="64" rx="8" fill="url(#e2ee-glow)" />
        <path d="M158 118 L200 152 L242 118" fill="none" stroke={INK} strokeOpacity="0.55" strokeWidth="2.5" />
        <circle cx="200" cy="150" r="9" fill={INK} fillOpacity="0.85" />
        <path d="M196 150 h8 M200 146 v8" stroke={PAPER} strokeWidth="1.6" strokeLinecap="round" />
      </g>

      <g fill={ACCENT} fillOpacity="0.5">
        <circle cx="200" cy="52" r="3" />
        <circle cx="200" cy="248" r="3" />
        <circle cx="120" cy="60" r="2" />
        <circle cx="280" cy="240" r="2" />
      </g>
    </Frame>
  );
}

/** A SIM card breaking apart into particles. */
export function NoSimVisual() {
  return (
    <Frame label="A SIM card dissolving, showing no phone number is required">
      <defs>
        <linearGradient id="sim-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={PAPER} stopOpacity="0.9" />
          <stop offset="100%" stopColor={PAPER} stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={INK} />
      <circle cx="150" cy="150" r="110" fill={ACCENT} fillOpacity="0.12" />

      <g>
        <path d="M96 96 h84 l24 24 v84 a10 10 0 0 1 -10 10 h-98 a10 10 0 0 1 -10 -10 v-98 a10 10 0 0 1 10 -10 z" fill="url(#sim-card)" />
        <path d="M180 96 v24 h24" fill="none" stroke={INK} strokeOpacity="0.4" strokeWidth="2" />
        <rect x="112" y="140" width="56" height="44" rx="6" fill="none" stroke={INK} strokeOpacity="0.45" strokeWidth="2" />
        <path d="M140 140 v44 M112 162 h56" stroke={INK} strokeOpacity="0.3" strokeWidth="1.5" />
      </g>

      <g fill={ACCENT}>
        <rect x="228" y="104" width="10" height="10" rx="2" opacity="0.9" />
        <rect x="252" y="88" width="7" height="7" rx="1.5" opacity="0.7" />
        <rect x="276" y="118" width="12" height="12" rx="2" opacity="0.55" />
        <rect x="244" y="140" width="6" height="6" rx="1.5" opacity="0.45" />
        <rect x="292" y="92" width="5" height="5" rx="1" opacity="0.35" />
        <rect x="308" y="132" width="8" height="8" rx="2" opacity="0.3" />
        <rect x="268" y="164" width="5" height="5" rx="1" opacity="0.25" />
      </g>

      <path d="M232 150 C264 150 288 150 320 150" stroke={ACCENT} strokeWidth="1.5" strokeDasharray="3 7" strokeOpacity="0.5" />
      <text x="200" y="262" textAnchor="middle" fill={MUTED} fontSize="11" letterSpacing="3">
        NO SIM · NO PHONE NUMBER
      </text>
    </Frame>
  );
}

/** Concentric rings forming an @ identity mark. */
export function UsernameVisual() {
  return (
    <Frame label="A username identity mark built from concentric rings">
      <defs>
        <linearGradient id="user-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={ACCENT} stopOpacity="0.95" />
          <stop offset="100%" stopColor={ACCENT} stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={INK} />
      <g stroke="url(#user-ring)" fill="none">
        <circle cx="200" cy="150" r="104" strokeWidth="1.5" strokeOpacity="0.35" />
        <circle cx="200" cy="150" r="78" strokeWidth="2" strokeOpacity="0.55" />
        <circle cx="200" cy="150" r="52" strokeWidth="2.5" strokeOpacity="0.8" />
      </g>
      <circle cx="200" cy="150" r="26" fill={ACCENT} fillOpacity="0.18" />
      <path
        d="M214 150 a14 14 0 1 1 -14 -14 a14 14 0 0 1 14 14 v6 a8 8 0 0 0 16 0 v-6 a30 30 0 1 0 -12 24"
        fill="none"
        stroke={PAPER}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g fill={ACCENT} fillOpacity="0.6">
        <circle cx="200" cy="34" r="3" />
        <circle cx="316" cy="150" r="3" />
        <circle cx="200" cy="266" r="3" />
        <circle cx="84" cy="150" r="3" />
      </g>
    </Frame>
  );
}

/** Locked media cards. */
export function MediaVisual() {
  return (
    <Frame label="Encrypted photos, videos and documents shown as locked cards">
      <defs>
        <linearGradient id="media-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={PAPER} stopOpacity="0.85" />
          <stop offset="100%" stopColor={PAPER} stopOpacity="0.3" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={INK} />
      <circle cx="200" cy="150" r="118" fill={ACCENT} fillOpacity="0.1" />

      <g transform="rotate(-8 150 150)">
        <rect x="86" y="96" width="104" height="76" rx="8" fill="url(#media-card)" />
        <path d="M96 158 l24 -26 l18 20 l14 -14 l22 20" fill="none" stroke={INK} strokeOpacity="0.45" strokeWidth="2" />
        <circle cx="164" cy="116" r="7" fill={ACCENT} fillOpacity="0.8" />
      </g>

      <g transform="rotate(6 250 160)">
        <rect x="196" y="112" width="112" height="80" rx="8" fill="url(#media-card)" />
        <path d="M232 152 l14 -16 l14 16 z" fill={INK} fillOpacity="0.5" />
        <rect x="212" y="170" width="80" height="6" rx="3" fill={INK} fillOpacity="0.25" />
      </g>

      <g transform="translate(200 214)">
        <rect x="-26" y="-6" width="52" height="40" rx="8" fill={ACCENT} />
        <path d="M-10 -6 v-8 a10 10 0 0 1 20 0 v8" fill="none" stroke={ACCENT} strokeWidth="4" />
        <circle cx="0" cy="12" r="4" fill={INK} />
        <path d="M0 16 v8" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      </g>
    </Frame>
  );
}

/** Layered shield protecting a key. */
export function SecurityVisual() {
  return (
    <Frame label="A layered shield protecting an account key">
      <defs>
        <linearGradient id="shield-a" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={ACCENT} stopOpacity="0.85" />
          <stop offset="100%" stopColor={ACCENT} stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={INK} />
      <circle cx="200" cy="150" r="112" fill={ACCENT} fillOpacity="0.1" />

      <path d="M200 52 L286 88 v66 c0 46 -36 78 -86 96 c-50 -18 -86 -50 -86 -96 V88 z" fill="url(#shield-a)" fillOpacity="0.35" stroke={ACCENT} strokeWidth="2" />
      <path d="M200 76 L262 102 v54 c0 34 -26 58 -62 72 c-36 -14 -62 -38 -62 -72 v-54 z" fill="none" stroke={PAPER} strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M200 98 L240 115 v42 c0 24 -18 41 -40 51 c-22 -10 -40 -27 -40 -51 v-42 z" fill={INK} fillOpacity="0.35" />

      <g transform="translate(200 158)">
        <circle cx="-14" cy="-6" r="12" fill="none" stroke={PAPER} strokeWidth="3" />
        <path d="M-4 -2 h30 v10 h-8 v8 h-8 v-8 h-14 z" fill={PAPER} />
      </g>

      <g stroke={ACCENT} strokeOpacity="0.45" strokeWidth="1.5">
        <path d="M60 96 h34 M60 116 h22" />
        <path d="M306 190 h34 M318 210 h22" />
      </g>
    </Frame>
  );
}

/** Two people connected by an encrypted waveform. */
export function CallsVisual() {
  return (
    <Frame label="Two people connected by an encrypted audio and video call">
      <defs>
        <linearGradient id="call-wave" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={ACCENT} stopOpacity="0.2" />
          <stop offset="50%" stopColor={ACCENT} stopOpacity="1" />
          <stop offset="100%" stopColor={ACCENT} stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={INK} />
      <circle cx="200" cy="150" r="118" fill={ACCENT} fillOpacity="0.08" />

      <g>
        <circle cx="92" cy="128" r="26" fill={PAPER} fillOpacity="0.85" />
        <path d="M52 214 c0 -26 18 -44 40 -44 s40 18 40 44 z" fill={PAPER} fillOpacity="0.55" />
      </g>
      <g>
        <circle cx="308" cy="128" r="26" fill={PAPER} fillOpacity="0.85" />
        <path d="M268 214 c0 -26 18 -44 40 -44 s40 18 40 44 z" fill={PAPER} fillOpacity="0.55" />
      </g>

      <path
        d="M132 150 h18 l10 -26 l14 52 l12 -38 l10 24 l12 -12 h60"
        fill="none"
        stroke="url(#call-wave)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <g transform="translate(200 226)">
        <rect x="-30" y="-14" width="60" height="28" rx="14" fill={ACCENT} fillOpacity="0.9" />
        <path d="M-8 -4 a8 8 0 0 1 16 0 v8 a8 8 0 0 1 -16 0 z" fill={INK} fillOpacity="0.7" />
      </g>

      <g fill={ACCENT} fillOpacity="0.5">
        <circle cx="200" cy="52" r="3" />
        <circle cx="200" cy="248" r="2.5" />
      </g>
    </Frame>
  );
}
