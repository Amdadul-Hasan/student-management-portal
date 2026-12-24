export type SubmissionType = 'link' | 'file';

export interface Assignment {
  id: number;
  semester_id: number;
  title: string;
  description: string;
  due_at: string;
  max_marks: number;
  is_team: boolean;
  submission_type: SubmissionType;
  late_penalty_percent_per_day: number;
  hard_cutoff_at: string | null;
  created_at: string;
}

export interface AssignmentCreateInput {
  semester_id?: number;
  title: string;
  description?: string;
  due_at: string;
  max_marks: number;
  is_team: boolean;
  submission_type: SubmissionType;
  late_penalty_percent_per_day?: number;
  hard_cutoff_at?: string | null;
}

export interface AssignmentUpdateInput {
  title: string;
  description: string;
  due_at: string;
  max_marks: number;
  is_team: boolean;
  submission_type: SubmissionType;
  late_penalty_percent_per_day?: number;
  hard_cutoff_at?: string | null;
}

export interface AssignmentSubmission {
  id: number;
  assignment_id: number;
  student_id: number | null;
  team_id: number | null;
  url: string | null;
  file_path: string | null;
  submitted_at: string;
  penalty_percent: number;
  marks: number | null;
  feedback: string | null;
}

export interface StudentAssignment extends Assignment {
  submission: AssignmentSubmission | null;
}

export interface AssignmentInput {
  semester_id?: number;
  title: string;
  description: string;
  due_at: string;
  max_marks: number;
  is_team: boolean;
  submission_type: SubmissionType;
  late_penalty_percent_per_day?: number;
  hard_cutoff_at?: string | null;
}

export interface DeleteAssignmentResult {
  deleted: true;
}
