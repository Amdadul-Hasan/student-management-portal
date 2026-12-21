import { AttendanceEntity } from './attendance';
import { ExamEntity } from './exams';
import { ExamSubmissionEntity } from './exam_submissions';
import { SessionEntity } from './sessions';
import { StudentEntity } from './students';
import { SemesterEntity } from './semesters';
import { CheckpointEntity } from './checkpoints';
import { RubricItemEntity } from './rubric_items';
import { CheckpointMarkEntity } from './checkpoint_marks';
import { CheckpointCommentEntity } from './checkpoint_comments';

export {
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SessionEntity,
  StudentEntity,
  SemesterEntity,
  CheckpointEntity,
  RubricItemEntity,
  CheckpointMarkEntity,
  CheckpointCommentEntity,
};

export const entities = [
  StudentEntity,
  SessionEntity,
  AttendanceEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SemesterEntity,
  CheckpointEntity,
  RubricItemEntity,
  CheckpointMarkEntity,
  CheckpointCommentEntity,
];
