/**
 * Reaction event tracking.
 *
 * The animation must fire on every *new* reaction event, not once per emoji.
 * That rules out a sessionStorage guard keyed by message+emoji, which is what
 * the previous implementation used: it could never re-fire for a re-add or for
 * a second user reacting with the same emoji.
 *
 * The identity of a reaction is message + user + emoji. It is deliberately not
 * time-based: one add produces both a broadcast echo and a postgres INSERT, and
 * those carry different timestamps, so a timestamp key would double-fire.
 */

export interface ReactionRow {
  message_id: string;
  user_id: string;
  emoji: string;
}

export function reactionKey(messageId: string, userId: string, emoji: string): string {
  return `${messageId}:${userId}:${emoji}`;
}

export function pillKey(messageId: string, emoji: string): string {
  return `${messageId}:${emoji}`;
}

export class ReactionPulseTracker {
  /** Reactions currently on screen. */
  private active = new Set<string>();
  /** messageId:emoji -> number of new events seen while this chat was open. */
  private pulses: Record<string, number> = {};

  /**
   * Adopts a full load without animating. Called on open and on conversation
   * switch, so reopening a chat or scrolling history never replays anything.
   */
  seed(rows: ReactionRow[]): void {
    this.active.clear();
    for (const row of rows) {
      this.active.add(reactionKey(row.message_id, row.user_id, row.emoji));
    }
  }

  /** Returns true when this is a genuinely new event worth animating. */
  add(messageId: string, userId: string, emoji: string): boolean {
    const key = reactionKey(messageId, userId, emoji);
    if (this.active.has(key)) return false;
    this.active.add(key);
    const pk = pillKey(messageId, emoji);
    this.pulses[pk] = (this.pulses[pk] ?? 0) + 1;
    return true;
  }

  /** Frees the identity so a later re-add counts as new again. */
  remove(messageId: string, userId: string, emoji: string): void {
    this.active.delete(reactionKey(messageId, userId, emoji));
  }

  pulseFor(messageId: string, emoji: string): number {
    return this.pulses[pillKey(messageId, emoji)] ?? 0;
  }

  snapshot(): Record<string, number> {
    return { ...this.pulses };
  }

  reset(): void {
    this.active.clear();
    this.pulses = {};
  }
}
