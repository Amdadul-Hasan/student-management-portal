import 'reflect-metadata';
import path from 'path';
import { DataSource } from 'typeorm';
import { entities } from './schemas';

// Loaded by glob so new migrations need no shared registry. TypeORM orders them by the
// timestamp in the class name. '[0-9]*-*' skips any non-migration file in the folder.
export const migrations = [path.join(__dirname, 'migrations', '[0-9]*-*.{ts,js}').replace(/\\/g, '/')];
// Not initialized. The app uses createDb(); the TypeORM CLI uses data-source.ts.
export function createDataSource(filename: string): DataSource {
  return new DataSource({
    type: 'better-sqlite3',
    database: filename,
    entities,
    migrations,
    // TypeORM turns foreign_keys on for this driver; WAL is kept from the knex setup.
    enableWAL: true,
  });
}

export async function createDb(filename: string): Promise<DataSource> {
  const db = createDataSource(filename);

  await db.initialize();
  await db.runMigrations();

  return db;
}
