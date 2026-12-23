import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ExamEntity } from './exams';
import { StudentEntity } from './students';

@Entity('exam_submissions')
@Unique(['exam_id', 'student_id'])
export class ExamSubmissionEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  exam_id!: number;

  @Column({ type: 'integer' })
  student_id!: number;

  // JSON text of (number | number[] | null)[]
  @Column({ type: 'text' })
  answers!: string;

  @Column({ type: 'real' })
  score!: number;

  @Column({ type: 'text', default: () => 'CURRENT_TIMESTAMP' })
  submitted_at!: string;

  @ManyToOne(() => ExamEntity)
  @JoinColumn({ name: 'exam_id' })
  exam?: ExamEntity;

  @ManyToOne(() => StudentEntity)
  @JoinColumn({ name: 'student_id' })
  student?: StudentEntity;
}
