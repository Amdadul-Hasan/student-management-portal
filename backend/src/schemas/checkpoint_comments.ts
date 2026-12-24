import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { CheckpointEntity } from './checkpoints';
import { StudentEntity } from './students';

@Entity('checkpoint_comments')
@Unique(['checkpoint_id', 'student_id'])
export class CheckpointCommentEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  checkpoint_id!: number;

  @Column({ type: 'integer' })
  student_id!: number;

  @Column({ type: 'text' })
  comment!: string;

  @ManyToOne(() => CheckpointEntity)
  @JoinColumn({ name: 'checkpoint_id' })
  checkpoint?: CheckpointEntity;

  @ManyToOne(() => StudentEntity)
  @JoinColumn({ name: 'student_id' })
  student?: StudentEntity;
}
