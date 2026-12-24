export function getAssignmentDueStatus(
  dueAt: string,
  hasSubmission: boolean,
  now: number
): 'Overdue' | 'Due soon' | null {

  // Check whether the assignment is already submitted
  if (hasSubmission) {
    return null;
  }

  // Convert deadline into milliseconds
  const dueTime = Date.parse(dueAt);

  // Check whether the date is valid
  if (Number.isNaN(dueTime)) {
    return null;
  }

  // Calculate remaining time in hours
  const hoursUntilDue = (dueTime - now) / (1000 * 60 * 60);

  // Deadline has passed
  if (hoursUntilDue < 0) {
    return 'Overdue';
  }

  // Deadline is within 48 hours
  if (hoursUntilDue <= 48) {
    return 'Due soon';
  }

  return null;
}

// Props for the due-status component
type AssignmentDueLabelProps = {
  dueAt: string;
  hasSubmission: boolean;
  now?: number;
};

// Display the due-status label
export function AssignmentDueLabel({
  dueAt,
  hasSubmission,
  now = Date.now(),
}: AssignmentDueLabelProps) {

  const status = getAssignmentDueStatus(dueAt, hasSubmission, now);

  if (!status) {
    return null;
  }

  return (
    <span className={`assignment-due-status ${status.toLowerCase().replace(' ', '-')}`}>
      {status}
    </span>
  );
}