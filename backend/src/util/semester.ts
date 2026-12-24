import type { DataSource } from 'typeorm';
import type { Semester } from 'portal-shared';
import { SemesterEntity } from '../schemas';

export async function getActiveSemester(db: DataSource): Promise<Semester | null> {
  return db.getRepository(SemesterEntity).findOneBy({ is_active: true });
}

export class SemesterNotFoundError extends Error {}
export class ArchivedSemesterError extends Error {}

export async function setActiveSemester(db: DataSource, id: number): Promise<void> {
  const repo = db.getRepository(SemesterEntity);

  // Check the target and switch all rows in one statement. If the target is
  // missing or archived, leave the current semester active.
  const { affected } = await repo
    .createQueryBuilder()
    .update()
    .set({ is_active: () => '(id = :id)' })
    .where('EXISTS (SELECT 1 FROM semesters WHERE id = :id AND is_archived = 0)', { id })
    .execute();

  if (affected === 0) {
    if (!(await repo.existsBy({ id }))) throw new SemesterNotFoundError(`Semester ${id} not found`);
    throw new ArchivedSemesterError('Archived semesters cannot be activated');
  }
}
