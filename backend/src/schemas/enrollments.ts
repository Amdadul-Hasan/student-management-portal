import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { SectionEntity } from './sections';
import { SemesterEntity } from './semesters';
import { StudentEntity } from './students';

@Entity('enrollments')
@Unique(['student_id', 'semester_id'])
export class EnrollmentEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  student_id!: number;

  @Column({ type: 'integer' })
  semester_id!: number;

  @Column({ type: 'integer' })
  section_id!: number;

  @ManyToOne(() => StudentEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student?: StudentEntity;

  @ManyToOne(() => SemesterEntity)
  @JoinColumn({ name: 'semester_id' })
  semester?: SemesterEntity;

  @ManyToOne(() => SectionEntity)
  @JoinColumn({ name: 'section_id' })
  section?: SectionEntity;
}