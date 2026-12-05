import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { SECTIONS, type Section } from 'portal-shared';

// Column types are spelled out everywhere in this folder: tsx and vitest compile
// with esbuild, which does not emit the design:type metadata TypeORM would infer from.
@Entity('students')
export class StudentEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'text', unique: true })
  roll_number!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'text', nullable: true })
  email!: string | null;

  @Column({ type: 'simple-enum', enum: [...SECTIONS] })
  section!: Section;
}
