import type { MigrationInterface, QueryRunner } from 'typeorm';

// Login sessions for express-session (see util/session-store.ts).
// Not the "sessions" table, which holds class sessions.
export class AddAuthSessions1796601600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "auth_sessions" ("sid" text PRIMARY KEY NOT NULL, "data" text NOT NULL, "expires_at" integer NOT NULL)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "auth_sessions"`);
  }
}
