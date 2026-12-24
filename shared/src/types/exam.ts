// One single-choice MCQ. `answer` is the index into `options`.
export interface SingleQuestion {
  type: 'single';
  question: string;
  options: string[];
  answer: number;
  marks: number;
}

// One select-all-that-apply MCQ. `answers` contains indexes into `options`.
export interface MultipleQuestion {
  type: 'multiple';
  question: string;
  options: string[];
  answers: number[];
  marks: number;
}

export type Question = SingleQuestion | MultipleQuestion;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

// Question as shown to students: no answer keys.
export type PublicQuestion = DistributiveOmit<Question, 'answer' | 'answers'>;

// Row of the exams table (questions is stored as JSON text).
export interface ExamRow {
  id: number;
  title: string;
  questions: string;
  // ISO 8601 UTC; null only on exams created before the window existed, meaning open on that side
  starts_at: string | null;
  ends_at: string | null;
  // markdown; null when the exam has no story
  story: string | null;
  share_token: string;
  created_at: string;
  semester_id: number;
}

// Exam with questions parsed.
export interface Exam extends Omit<ExamRow, 'questions'> {
  questions: Question[];
}

// Body of POST /exams.
export interface ExamInput {
  title: string;
  questions: Question[];
  // ISO 8601 date-times; ends_at must be after starts_at
  starts_at: string;
  ends_at: string;
  // markdown; omit, null or blank for no story
  story?: string | null;
}

// Body of PUT /exams/:id. Existing legacy null times may be preserved.
export interface ExamUpdateInput extends Omit<ExamInput, 'starts_at' | 'ends_at'> {
  starts_at: string | null;
  ends_at: string | null;
}

// POST /exams (201)
export interface CreateExamResult {
  id: number;
  title: string;
  share_token: string;
}

// PUT /exams/:id (200)
export interface UpdateExamResult extends CreateExamResult {
  regraded: number;
}

// GET /exams item.
export interface ExamListItem {
  id: number;
  title: string;
  starts_at: string | null;
  ends_at: string | null;
  share_token: string;
  created_at: string;
  semester_id: number;
  submission_count: number;
}

// GET /exams/:token (public)
export interface ExamPublic {
  title: string;
  // empty until the exam opens
  questions: PublicQuestion[];
  starts_at: string | null;
  ends_at: string | null;
  story: string | null;
}

// Body of POST /exams/:token/start.
export interface StartExamInput {
  roll_number: string;
}

// POST /exams/:token/start. remaining_seconds until the exam closes, computed on the server (student clocks can be off); null when it never closes.
export interface StartExamResult {
  remaining_seconds: number | null;
}

// Row of the exam_submissions table (answers is stored as JSON text).
export interface ExamSubmission {
  id: number;
  exam_id: number;
  student_id: number;
  answers: string;
  score: number;
  submitted_at: string;
}

// GET /exams/:id/submissions item.
export interface ExamSubmissionRow {
  roll_number: string;
  name: string;
  score: number;
  submitted_at: string;
}

export interface ExamAnalysisQuestion {
  index: number;
  question: string;
  marks: number;
  answered: number;
  correct: number;
  // correct / submission_count, so unanswered counts as wrong; one decimal, null without submissions
  percent_correct: number | null;
  option_counts: number[];
  correct_options: number[];
}

// GET /exams/:id/analysis (admin only: includes the answer key).
export interface ExamAnalysis {
  submission_count: number;
  questions: ExamAnalysisQuestion[];
}

// Body of POST /exams/:token/submit. Multiple-choice entries use arrays; unanswered entries use null.
export type SubmittedAnswer = number | number[] | null;

export interface SubmitExamInput {
  roll_number: string;
  answers: SubmittedAnswer[];
}

// POST /exams/:token/submit
export interface SubmitExamResult {
  score: number;
  max_score: number;
}
