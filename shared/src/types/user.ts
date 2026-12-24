// The Google account ID (google_sub) is only needed on the backend.
export interface User {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'student';
  student_id: number | null;
  created_at: string;
}
