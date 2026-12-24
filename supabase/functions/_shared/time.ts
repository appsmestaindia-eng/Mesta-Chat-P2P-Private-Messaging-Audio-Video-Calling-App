export const DEFAULT_TIME_ZONE = 'Asia/Kolkata';

/** Minutes since midnight on the user's own clock, for quiet hours and DND. */
export function minutesInZone(date: Date, timeZone?: string | null): number {
  const read = (zone: string) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    return part('hour') * 60 + part('minute');
  };
  try {
    return read(timeZone || DEFAULT_TIME_ZONE);
  } catch {
    return read(DEFAULT_TIME_ZONE);
  }
}
