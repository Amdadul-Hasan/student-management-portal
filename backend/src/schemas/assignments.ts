import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { SubmissionType } from 'portal-shared';
import { SemesterEntity } from './semesters';

// Dates are ISO 8601 UTC text, the same way ExamEntity.starts_at is stored.
@Entity('assignments')
export class AssignmentEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  semester_id!: number;

  @Column({ type: 'text' })
  title!: string;

  // Markdown.
  @Column({ type: 'text', default: '' })
  description!: string;

  @Column({ type: 'text' })
  due_at!: string;

  // The route validates this is above 0.
  @Column({ type: 'integer' })
  max_marks!: number;

  @Column({ type: 'boolean', default: false })
  is_team!: boolean;

  @Column({ type: 'simple-enum', enum: ['link', 'file'], default: 'link' })
  submission_type!: SubmissionType;

  @Column({ type: 'text', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: string;

  @ManyToOne(() => SemesterEntity)
  @JoinColumn({ name: 'semester_id' })
  semester?: SemesterEntity;
}