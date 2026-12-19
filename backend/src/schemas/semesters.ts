import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { Term } from 'portal-shared';

@Entity('semesters')
@Unique(['term', 'year'])
export class SemesterEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'simple-enum', enum: ['Fall', 'Spring'] })
  term!: Term;

  @Column({ type: 'integer' })
  year!: number;

  @Column({ type: 'boolean', default: false })
  is_active!: boolean;

  @Column({ type: 'boolean', default: false })
  is_archived!: boolean;

  @Column({ type: 'text', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: string;
}