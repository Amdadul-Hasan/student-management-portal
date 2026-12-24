export interface LatePolicy {
  late_penalty_percent_per_day: number;
  hard_cutoff_at: string | null;
}

export interface LatePolicyResult {
  allowed: boolean;
  penalty_percent: number;
}

export function checkLateness(
  dueAt: string,
  submittedAt: string,
  policy: LatePolicy,
): LatePolicyResult {
  const dueTime = Date.parse(dueAt);
  const submittedTime = Date.parse(submittedAt);
  const cutoffTime = policy.hard_cutoff_at === null
    ? null
    : Date.parse(policy.hard_cutoff_at);

  if (cutoffTime !== null && Number.isFinite(cutoffTime) && submittedTime > cutoffTime) {
    return { allowed: false, penalty_percent: 0 };
  }

  if (!Number.isFinite(dueTime) || !Number.isFinite(submittedTime) || submittedTime <= dueTime) {
    return { allowed: true, penalty_percent: 0 };
  }

  const elapsed = submittedTime - dueTime;
  const daysLate = Math.ceil(elapsed / (24 * 60 * 60 * 1000));
  const penalty = daysLate * policy.late_penalty_percent_per_day;

  return {
    allowed: true,
    penalty_percent: Math.min(100, Math.max(0, penalty)),
  };
}
