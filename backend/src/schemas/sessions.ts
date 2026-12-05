import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { SECTIONS, type Section } from 'portal-shared';

// Timestamps are 'text' so rows keep the 'YYYY-MM-DD HH:MM:SS' string SQLite stores.
// A 'datetime' column would come back as a Date and change the API output.
@Entity('sessions')
export class SessionEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'simple-enum', enum: [...SECTIONS] })
  section!: Section;

  @Column({ type: 'text', nullable: true })
  name!: string | null;

  @Column({ type: 'integer' })
  max_marks!: number;

  @Column({ type: 'simple-enum', enum: ['active', 'closed'], default: 'active' })
  status!: 'active' | 'closed';

  @Column({ type: 'text', default: () => 'CURRENT_TIMESTAMP' })
  started_at!: string;

  @Column({ type: 'text', nullable: true })
  closed_at!: string | null;

  @Column({ type: 'text', nullable: true })
  expires_at!: string | null;
}
