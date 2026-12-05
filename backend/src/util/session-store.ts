import { Store, type SessionData } from 'express-session';
import type { DataSource } from 'typeorm';

type Callback = (err?: unknown, value?: SessionData | null) => void;

// Keeps login sessions in the app's SQLite db, so they survive a server restart.
// The default MemoryStore loses them on every restart.
export class SqliteSessionStore extends Store {
  constructor(private readonly db: DataSource) {
    super();
  }

  get(sid: string, cb: Callback): void {
    this.db
      .query(`SELECT "data" FROM "auth_sessions" WHERE "sid" = ? AND "expires_at" > ?`, [sid, Date.now()])
      .then((rows: { data: string }[]) => cb(null, rows[0] ? JSON.parse(rows[0].data) : null))
      .catch(cb);
  }

  set(sid: string, sess: SessionData, cb: Callback = () => {}): void {
    // Sweep expired rows here so abandoned sessions don't pile up.
    this.db
      .query(`DELETE FROM "auth_sessions" WHERE "expires_at" <= ?`, [Date.now()])
      .then(() =>
        this.db.query(
          `INSERT INTO "auth_sessions" ("sid", "data", "expires_at") VALUES (?, ?, ?)
           ON CONFLICT("sid") DO UPDATE SET "data" = excluded."data", "expires_at" = excluded."expires_at"`,
          [sid, JSON.stringify(sess), expiresAt(sess)],
        ),
      )
      .then(() => cb())
      .catch(cb);
  }

  touch(sid: string, sess: SessionData, cb: Callback = () => {}): void {
    this.db
      .query(`UPDATE "auth_sessions" SET "expires_at" = ? WHERE "sid" = ?`, [expiresAt(sess), sid])
      .then(() => cb())
      .catch(cb);
  }

  destroy(sid: string, cb: Callback = () => {}): void {
    this.db
      .query(`DELETE FROM "auth_sessions" WHERE "sid" = ?`, [sid])
      .then(() => cb())
      .catch(cb);
  }
}

function expiresAt(sess: SessionData): number {
  // cookie.expires is a Date (or its JSON string); unset only if the cookie has no maxAge.
  return sess.cookie.expires ? new Date(sess.cookie.expires).getTime() : Date.now() + 24 * 60 * 60 * 1000;
}
