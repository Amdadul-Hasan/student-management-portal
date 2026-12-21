export const LOW_ATTENDANCE_THRESHOLD = 70;

// Returns null when no sessions have been held ("no data yet"), not 0, so a student is not shown as
// failing before the first class. Callers decide how to display it.
// The result is rounded to a whole number with Math.round, the same as the dashboard. Compare the
// rounded value with LOW_ATTENDANCE_THRESHOLD: 139 of 200 is 69.5%, which rounds to 70 and is not low.
// attended * 100 is divided by held, not the other way round, because (23 / 40) * 100 gives
// 57.49999999999999 and would round down instead of up.
// attended can only be larger than held with bad data, so the result is clamped to 100.
export function attendancePercent(held: number, attended: number): number | null {
  if (held <= 0) return null;

  return Math.min(100, Math.round((attended * 100) / held));
}
