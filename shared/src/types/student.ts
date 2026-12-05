import type { Section } from '../util/sections';

// Row of the students table.
export interface Student {
  id: number;
  roll_number: string;
  name: string;
  email: string | null;
  section: Section;
}

// Body of POST /students and each item of POST /students/bulk.
export interface StudentInput {
  roll_number: string;
  name: string;
  section: Section;
  email?: string | null;
}

// Body of PUT /students/:id. section is optional (kept as is when omitted).
export interface StudentUpdateInput {
  roll_number: string;
  name: string;
  email?: string | null;
  section?: Section;
}

export interface BulkCreateStudentsInput {
  students: StudentInput[];
}

// POST /students/bulk
export interface BulkCreateStudentsResult {
  inserted: number;
  skipped: number;
}

// DELETE /students/:id
export interface DeleteStudentResult {
  deleted: true;
}
