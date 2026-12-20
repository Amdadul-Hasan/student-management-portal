import { AttendanceEntity } from './attendance';
import { ExamEntity } from './exams';
import { ExamSubmissionEntity } from './exam_submissions';
import { SessionEntity } from './sessions';
import { StudentEntity } from './students';
import { SemesterEntity } from './semesters';
import { LabEntity } from './labs';
import { MaterialEntity } from './materials';

export {
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SessionEntity,
  StudentEntity,
  SemesterEntity,
  LabEntity,
  MaterialEntity,
};

export const entities = [
  StudentEntity,
  SessionEntity,
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SemesterEntity,
  LabEntity,
  MaterialEntity,
];
