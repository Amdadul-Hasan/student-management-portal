import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { RubricItemEntity } from './rubric_items';
import { StudentEntity } from './students';

@Entity('checkpoint_marks')
@Unique(['rubric_item_id', 'student_id'])
export class CheckpointMarkEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer' })
  rubric_item_id!: number;

  @Column({ type: 'integer' })
  student_id!: number;

  @Column({ type: 'real' })
  marks!: number;

  @ManyToOne(() => RubricItemEntity)
  @JoinColumn({ name: 'rubric_item_id' })
  rubric_item?: RubricItemEntity;

  @ManyToOne(() => StudentEntity)
  @JoinColumn({ name: 'student_id' })
  student?: StudentEntity;
}
