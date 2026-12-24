import { AttendanceEntity } from './attendance';
import { ExamEntity } from './exams';
import { ExamSubmissionEntity } from './exam_submissions';
import { SectionEntity } from './sections';
import { SessionEntity } from './sessions';
import { StudentEntity } from './students';
import { SemesterEntity } from './semesters';
import { LabEntity } from './labs';
import { MaterialEntity } from './materials';
import { UserEntity } from './users';

export {
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SectionEntity,
  SessionEntity,
  StudentEntity,
  SemesterEntity,
  LabEntity,
  MaterialEntity,
  UserEntity,
};

export const entities = [
  StudentEntity,
  SessionEntity,
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SemesterEntity,
  SectionEntity,
  LabEntity,
  MaterialEntity,
  UserEntity,
];
