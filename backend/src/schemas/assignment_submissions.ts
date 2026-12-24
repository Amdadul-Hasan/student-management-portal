import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { AssignmentEntity } from './assignments';
import { StudentEntity } from './students';

@Entity('assignment_submissions')
@Check('CHK_assignment_submission_owner', '(student_id IS NOT NULL AND team_id IS NULL) OR (student_id IS NULL AND team_id IS NOT NULL)')
@Unique(['assignment_id', 'student_id'])
@Unique(['assignment_id', 'team_id'])
export class AssignmentSubmissionEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  assignment_id!: number;

  @ManyToOne(() => AssignmentEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assignment_id' })
  assignment!: AssignmentEntity;

  @Column({ type: 'integer', nullable: true })
  student_id!: number | null;

  @ManyToOne(() => StudentEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: StudentEntity | null;

  @Column({ type: 'integer', nullable: true })
  team_id!: number | null;

  @Column({ type: 'text', nullable: true })
  url!: string | null;

  @Column({ type: 'text', nullable: true })
  file_path!: string | null;

  @Column({ type: 'text' })
  submitted_at!: string;

  @Column({ type: 'real', default: 0 })
  penalty_percent!: number;

  @Column({ type: 'real', nullable: true })
  marks!: number | null;

  @Column({ type: 'text', nullable: true })
  feedback!: string | null;
}
