import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CheckpointEntity } from './checkpoints';

@Entity('rubric_items')
export class RubricItemEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  checkpoint_id!: number;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'real' })
  max_marks!: number;

  @Column({ type: 'integer' })
  position!: number;

  @ManyToOne(() => CheckpointEntity)
  @JoinColumn({ name: 'checkpoint_id' })
  checkpoint?: CheckpointEntity;
}
