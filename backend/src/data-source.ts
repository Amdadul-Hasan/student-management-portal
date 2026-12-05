import './env';
import path from 'path';
import { createDataSource } from './db';

// Only the TypeORM CLI imports this (see the migrate:* scripts in package.json).
// The path is resolved the same way as in server.ts, so the CLI targets the app's database.
const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : path.join(__dirname, '..', 'data.sqlite');

export default createDataSource(dbPath);
