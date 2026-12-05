// One MCQ. `answer` is the index into `options`.
export interface Question {
  question: string;
  options: string[];
  answer: number;
  marks: number;
}

// Question as shown to students: no answer key.
export type PublicQuestion = Omit<Question, 'answer'>;

// Row of the exams table (questions is stored as JSON text).
export interface ExamRow {
  id: number;
  title: string;
  questions: string;
  share_token: string;
  created_at: string;
}

// Exam with questions parsed.
export interface Exam extends Omit<ExamRow, 'questions'> {
  questions: Question[];
}

// Body of POST /exams.
export interface ExamInput {
  title: string;
  questions: Question[];
}

// POST /exams (201)
export interface CreateExamResult {
  id: number;
  title: string;
  share_token: string;
}

// GET /exams item.
export interface ExamListItem {
  id: number;
  title: string;
  share_token: string;
  created_at: string;
  submission_count: number;
}

// GET /exams/:token (public)
export interface ExamPublic {
  title: string;
  questions: PublicQuestion[];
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

// Body of POST /exams/:token/submit. answers[i] is the chosen option index for question i.
export interface SubmitExamInput {
  roll_number: string;
  answers: (number | null)[];
}

// POST /exams/:token/submit
export interface SubmitExamResult {
  score: number;
  max_score: number;
}
