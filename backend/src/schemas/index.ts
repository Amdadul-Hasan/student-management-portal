import { AttendanceEntity } from './attendance';
import { ExamEntity } from './exams';
import { ExamSubmissionEntity } from './exam_submissions';
import { SessionEntity } from './sessions';
import { StudentEntity } from './students';
import { SemesterEntity } from './semesters';

export {
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SessionEntity,
  StudentEntity,
  SemesterEntity,
};

export const entities = [
  StudentEntity,
  SessionEntity,
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SemesterEntity,
];
