export type SubmissionType = 'link' | 'file';

// Row of the assignments table.
export interface Assignment {
  id: number;
  semester_id: number;
  title: string;
  // Markdown.
  description: string;
  // ISO 8601 UTC.
  due_at: string;
  max_marks: number;
  is_team: boolean;
  submission_type: SubmissionType;
  created_at: string;
}