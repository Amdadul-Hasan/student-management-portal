import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { SubmissionType } from 'portal-shared';
import { SemesterEntity } from './semesters';

@Entity('assignments')
export class AssignmentEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  semester_id!: number;

  @ManyToOne(() => SemesterEntity)
  @JoinColumn({ name: 'semester_id' })
  semester!: SemesterEntity;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text', default: '' })
  description!: string;

  @Column({ type: 'text' })
  due_at!: string;

  @Column({ type: 'integer' })
  max_marks!: number;

  @Column({ type: 'boolean', default: false })
  is_team!: boolean;

  @Column({ type: 'simple-enum', enum: ['link', 'file'], default: 'link' })
  submission_type!: SubmissionType;

  @Column({ type: 'real', default: 0 })
  late_penalty_percent_per_day!: number;

  @Column({ type: 'text', nullable: true })
  hard_cutoff_at!: string | null;

  @Column({ type: 'text', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: string;
}
