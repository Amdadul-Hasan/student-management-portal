import type { DataSource } from 'typeorm';
import type { Semester } from 'portal-shared';
import { SemesterEntity } from '../schemas';

export async function getActiveSemester(db: DataSource): Promise<Semester | null> {
  return db.getRepository(SemesterEntity).findOneBy({ is_active: true });
}
export async function setActiveSemester(db: DataSource, id: number): Promise<void> {
  const repo = db.getRepository(SemesterEntity);
  if (!(await repo.existsBy({ id }))) {
    throw new Error(`Semester ${id} not found`);
  }

  await repo
    .createQueryBuilder()
    .update()
    .set({ is_active: () => '(id = :id)' })
    .setParameter('id', id)
    .execute();
}