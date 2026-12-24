import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { SemesterEntity } from './semesters';

@Entity('labs')
@Unique(['semester_id', 'number'])
export class LabEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  semester_id!: number;

  @Column({ type: 'text' })
  phase!: string;

  @Column({ type: 'integer' })
  number!: number;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text', default: '' })
  topics!: string;

  @Column({ type: 'integer', nullable: true })
  week!: number | null;

  @ManyToOne(() => SemesterEntity)
  @JoinColumn({ name: 'semester_id' })
  semester?: SemesterEntity;
}
