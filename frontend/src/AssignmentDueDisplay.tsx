import { getAssignmentDueStatus } from './assignmentDueStatus';
import './assignmentDueStyles.css';

type AssignmentDueDisplayProps = {
  dueAt: string;
  hasSubmission: boolean;
  now?: number;
};

export function AssignmentDueDisplay({
  dueAt,
  hasSubmission,
  now = Date.now(),
}: AssignmentDueDisplayProps) {

  const status = getAssignmentDueStatus(
    dueAt,
    hasSubmission,
    now
  );

  if (!status) {
    return null;
  }

  return (
    <span className={`assignment-due-status ${status.toLowerCase().replace(' ', '-')}`}>
      {status}
    </span>
  );
}