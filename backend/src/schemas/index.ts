import { AttendanceEntity } from './attendance';
import { ExamEntity } from './exams';
import { ExamSubmissionEntity } from './exam_submissions';
import { SessionEntity } from './sessions';
import { StudentEntity } from './students';
import { SemesterEntity } from './semesters';
import { UserEntity } from './users';

export {
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SessionEntity,
  StudentEntity,
  SemesterEntity,
  UserEntity,
};

export const entities = [
  StudentEntity,
  SessionEntity,
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SemesterEntity,
  UserEntity,
];
