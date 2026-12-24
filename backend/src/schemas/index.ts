import { AssignmentEntity } from './assignments';
import { AssignmentSubmissionEntity } from './assignment_submissions';
import { AttendanceEntity } from './attendance';
import { CheckpointCommentEntity } from './checkpoint_comments';
import { CheckpointEntity } from './checkpoints';
import { CheckpointMarkEntity } from './checkpoint_marks';
import { ExamEntity } from './exams';
import { ExamSubmissionEntity } from './exam_submissions';
import { LabEntity } from './labs';
import { MaterialEntity } from './materials';
import { RubricItemEntity } from './rubric_items';
import { SectionEntity } from './sections';
import { SemesterEntity } from './semesters';
import { SessionEntity } from './sessions';
import { StudentEntity } from './students';
import { UserEntity } from './users';
import { EnrollmentEntity } from './enrollments';

export {
  AssignmentEntity,
  AssignmentSubmissionEntity,
  AttendanceEntity,
  CheckpointCommentEntity,
  CheckpointEntity,
  CheckpointMarkEntity,
  ExamEntity,
  ExamSubmissionEntity,
  LabEntity,
  MaterialEntity,
  RubricItemEntity,
  SectionEntity,
  SemesterEntity,
  SessionEntity,
  StudentEntity,
  UserEntity,
  EnrollmentEntity,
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
  CheckpointEntity,
  RubricItemEntity,
  CheckpointMarkEntity,
  CheckpointCommentEntity,
  AssignmentEntity,
  AssignmentSubmissionEntity,
  EnrollmentEntity,
];
