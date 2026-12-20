import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { LabEntity } from './labs';

@Entity('materials')
export class MaterialEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  // null means the material belongs to the general resource library, not a lab
  @Column({ type: 'integer', nullable: true })
  lab_id!: number | null;

  @Column({ type: 'text' })
  category!: string;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text' })
  url!: string;

  @Column({ type: 'integer' })
  position!: number;

  @ManyToOne(() => LabEntity)
  @JoinColumn({ name: 'lab_id' })
  lab?: LabEntity;
}
