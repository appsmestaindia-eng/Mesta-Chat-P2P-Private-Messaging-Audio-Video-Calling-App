/**
 * Voice activity detection with hysteresis.
 *
 * The previous implementation picked the single loudest analyser every 250 ms
 * and marked only that one as speaking. Two consequences: exactly one person
 * could ever be highlighted, and any noise spike above the threshold stole the
 * highlight for a tick, which is the flicker this replaces.
 *
 * Here each participant carries its own state machine. A speaker must stay
 * above `attackThreshold` for `attackMs` before being shown, and must stay
 * below the lower `releaseThreshold` for `releaseMs` before being hidden. The
 * gap between the two thresholds is the hysteresis band: a voice that dips
 * between syllables does not drop out, and a door slam does not take over.
 */

export interface SpeakerTrackerOptions {
  /** RMS above which a participant may start speaking. */
  attackThreshold?: number;
  /** RMS below which an active speaker may stop. Must be < attackThreshold. */
  releaseThreshold?: number;
  /** How long the level must stay above attack before showing. */
  attackMs?: number;
  /** How long the level must stay below release before hiding. */
  releaseMs?: number;
  /** Cap on simultaneous indicators, loudest first. */
  maxSpeakers?: number;
}

const DEFAULTS: Required<SpeakerTrackerOptions> = {
  attackThreshold: 0.022,
  releaseThreshold: 0.012,
  attackMs: 180,
  releaseMs: 700,
  maxSpeakers: 3,
};

interface Entry {
  active: boolean;
  aboveSince: number | null;
  belowSince: number | null;
  level: number;
}

export class SpeakerTracker {
  private readonly opts: Required<SpeakerTrackerOptions>;
  private readonly state = new Map<string, Entry>();

  constructor(options: SpeakerTrackerOptions = {}) {
    this.opts = { ...DEFAULTS, ...options };
  }

  /**
   * Feeds one sample per participant and returns who should be shown speaking.
   * `now` is a monotonic millisecond clock, injected so tests are deterministic.
   */
  update(levels: Map<string, number>, now: number): Set<string> {
    const { attackThreshold, releaseThreshold, attackMs, releaseMs, maxSpeakers } = this.opts;

    for (const [id, level] of levels) {
      let entry = this.state.get(id);
      if (!entry) {
        entry = { active: false, aboveSince: null, belowSince: null, level: 0 };
        this.state.set(id, entry);
      }
      entry.level = level;

      if (!entry.active) {
        if (level >= attackThreshold) {
          if (entry.aboveSince === null) entry.aboveSince = now;
          if (now - entry.aboveSince >= attackMs) {
            entry.active = true;
            entry.belowSince = null;
          }
        } else {
          entry.aboveSince = null;
        }
      } else if (level < releaseThreshold) {
        if (entry.belowSince === null) entry.belowSince = now;
        if (now - entry.belowSince >= releaseMs) {
          entry.active = false;
          entry.aboveSince = null;
        }
      } else {
        entry.belowSince = null;
      }
    }

    // Drop anyone who left the call so their state cannot leak into a rejoin.
    for (const id of this.state.keys()) {
      if (!levels.has(id)) this.state.delete(id);
    }

    const active = [...this.state.entries()]
      .filter(([, entry]) => entry.active)
      .sort((a, b) => b[1].level - a[1].level)
      .slice(0, maxSpeakers)
      .map(([id]) => id);

    return new Set(active);
  }

  /** Clears all state, e.g. when the call ends. */
  reset(): void {
    this.state.clear();
  }
}
