import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { StudentEntity } from './students';

@Entity('users')
@Unique(['student_id'])
export class UserEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'text', unique: true })
  google_sub!: string;

  @Column({ type: 'text', unique: true })
  email!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'simple-enum', enum: ['admin', 'student'], default: 'student' })
  role!: 'admin' | 'student';

  @Column({ type: 'integer', nullable: true })
  student_id!: number | null;

  @Column({ type: 'text', default: () => 'CURRENT_TIMESTAMP' })
  created_at!: string;

  @ManyToOne(() => StudentEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'student_id' })
  student?: StudentEntity | null;
}
