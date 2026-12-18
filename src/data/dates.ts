/** End dates of offers, in the stores' time zone rather than the phone's. */
const TIME_ZONE = 'America/Toronto';
const DAY_MS = 86_400_000;

/** A number that goes up by one at each midnight in Toronto. */
function dayNumber(date: Date): number {
  const [month, day, year] = date
    .toLocaleDateString('en-US', { timeZone: TIME_ZONE, year: 'numeric', month: 'numeric', day: 'numeric' })
    .split('/')
    .map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

/** "Dec 30" */
export const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: TIME_ZONE });

/** "December 30, 2026" */
export const longDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: TIME_ZONE });

/** "Ends today", "Until Wednesday" within the coming week, "Until Dec 30" after that. */
export function untilLabel(iso: string, now = new Date()): string {
  const end = new Date(iso);
  const days = dayNumber(end) - dayNumber(now);
  if (days <= 0) return 'Ends today';
  if (days === 1) return 'Until tomorrow';
  if (days > 6) return `Until ${shortDate(iso)}`;
  return `Until ${end.toLocaleDateString('en-US', { weekday: 'long', timeZone: TIME_ZONE })}`;
}
