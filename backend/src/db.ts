import knex, { type Knex } from 'knex';
import { createSchema } from './schemas';

export async function createDb(filename: string): Promise<Knex> {
  const db = knex({
    client: 'better-sqlite3',
    connection: { filename },
    useNullAsDefault: true,
    pool: {
      // An in-memory database exists per connection, so it needs exactly one.
      ...(filename === ':memory:' ? { min: 1, max: 1 } : {}),
      afterCreate: (conn: any, done: (err: Error | null, conn: unknown) => void) => {
        conn.pragma('journal_mode = WAL');
        conn.pragma('foreign_keys = ON');
        done(null, conn);
      },
    },
  });
  await createSchema(db);
  return db;
}
