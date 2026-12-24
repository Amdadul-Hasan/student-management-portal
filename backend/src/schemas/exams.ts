import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('exams')
export class ExamEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'text' })
  title!: string;

  // JSON text of Question[]
  @Column({ type: 'text' })
  questions!: string;

  // ISO 8601 UTC. Required for new exams; null only on exams created before the window existed, meaning open on that side.
  @Column({ type: 'text', nullable: true })
  starts_at!: string | null;

  @Column({ type: 'text', nullable: true })
  ends_at!: string | null;

  // markdown; null when the exam has no story
  @Column({ type: 'text', nullable: true })
  story!: string | null;

  @Column({ type: 'text', unique: true })
  share_token!: string;

  @Column({ type: 'integer', nullable: true })
  semester_id!: number | null;

  @Column({ type: 'text', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: string;
}
