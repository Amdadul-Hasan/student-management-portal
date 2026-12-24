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
import { CheckpointEntity } from './checkpoints';
import { RubricItemEntity } from './rubric_items';
import { CheckpointMarkEntity } from './checkpoint_marks';
import { CheckpointCommentEntity } from './checkpoint_comments';
import { AssignmentEntity } from './assignments';
import { AssignmentSubmissionEntity } from './assignment_submissions';

export {
  AssignmentEntity,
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
  CheckpointEntity,
  RubricItemEntity,
  CheckpointMarkEntity,
  CheckpointCommentEntity,
  AssignmentSubmissionEntity,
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
];
