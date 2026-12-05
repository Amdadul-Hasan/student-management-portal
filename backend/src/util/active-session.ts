import type { DataSource } from 'typeorm';
import type { Session } from 'portal-shared';
import { SessionEntity } from '../schemas';

// Sessions past expires_at are closed lazily here, so every reader of "the active session"
// goes through one place instead of each checking the clock. closed_at is the expiry time.
export async function closeExpiredSessions(db: DataSource): Promise<void> {
  await db.getRepository(SessionEntity)
    .createQueryBuilder()
    .update()
    .set({ status: 'closed', closed_at: () => 'expires_at' })
    .where("status = 'active' AND expires_at IS NOT NULL AND expires_at <= CURRENT_TIMESTAMP")
    .execute();
}

export async function findActiveSession(db: DataSource): Promise<Session | null> {
  await closeExpiredSessions(db);

  return db.getRepository(SessionEntity).findOneBy({ status: 'active' });
}
