import { AttendanceEntity } from './attendance';
import { ExamEntity } from './exams';
import { ExamSubmissionEntity } from './exam_submissions';
import { SectionEntity } from './sections';
import { SessionEntity } from './sessions';
import { StudentEntity } from './students';
import { SemesterEntity } from './semesters';

export {
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SectionEntity,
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
  SectionEntity,
];
