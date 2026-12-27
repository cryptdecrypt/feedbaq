/** Small rules of attendance and leave, kept apart so they can be tested. */
export const LEAVE_KINDS = { annual: "Annual leave", sick: "Sick", personal: "Important matter", unpaid: "Unpaid leave" } as const;
export type LeaveKind = keyof typeof LEAVE_KINDS;

/** Calendar days from start to end, both included. */
export const leaveDays = (start: string, end: string) => Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000) + 1;

/** Minutes late. Arriving within the grace period counts as on time. Both times are "HH:MM". */
export function lateMinutes(now: string, start: string, grace: number): number {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const late = m(now) - m(start);
  return late > grace ? late : 0;
}

/** Distance between two points on the ground, in metres. */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return Math.round(12_742_000 * Math.asin(Math.sqrt(h)));
}
