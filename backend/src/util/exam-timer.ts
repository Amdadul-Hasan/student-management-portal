// ponytail: fixed slack so an auto-submit fired at 0:00 still lands after the network round trip.
// Raise it if students on slow connections get rejected.
export const SUBMIT_GRACE_SECONDS = 60;

// Exam times are ISO 8601 UTC strings; null means open on that side (exams created before the window existed).
export const notOpenYet = (startsAt: string | null, now = Date.now()) => startsAt !== null && now < Date.parse(startsAt);

// Seconds until the exam closes, by the server clock. Negative once it has closed; null when it never closes.
export function remainingSeconds(endsAt: string | null, now = Date.now()): number | null {
  return endsAt === null ? null : Math.floor((Date.parse(endsAt) - now) / 1000);
}
