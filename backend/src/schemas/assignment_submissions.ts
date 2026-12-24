import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { AssignmentEntity } from './assignments';
import { StudentEntity } from './students';

@Entity('assignment_submissions')
@Unique(['assignment_id', 'student_id'])
@Unique(['assignment_id', 'team_id'])
@Check('("student_id" IS NOT NULL) <> ("team_id" IS NOT NULL)')
export class AssignmentSubmissionEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  assignment_id!: number;

  @Column({ type: 'integer', nullable: true })
  student_id!: number | null;

  @Column({ type: 'integer', nullable: true })
  team_id!: number | null;

  @Column({ type: 'text', nullable: true })
  url!: string | null;

  @Column({ type: 'text', nullable: true })
  file_path!: string | null;

  // ISO 8601 UTC timestamp provided by the caller.
  @Column({ type: 'text' })
  submitted_at!: string;

  @Column({ type: 'real', default: 0 })
  penalty_percent!: number;

  @Column({ type: 'real', nullable: true })
  marks!: number | null;

  @Column({ type: 'text', nullable: true })
  feedback!: string | null;

  @ManyToOne(() => AssignmentEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assignment_id' })
  assignment?: AssignmentEntity;

  @ManyToOne(() => StudentEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student?: StudentEntity | null;
}