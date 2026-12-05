import type { MigrationInterface, QueryRunner } from 'typeorm';

// Databases created by the old knex createSchema() already hold these tables, so every
// statement is guarded and the migration is safe to run on them. The constraint names
// match what TypeORM generates, so a later migration:generate does not see a difference.
export class InitialSchema1796428800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "students" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "roll_number" text NOT NULL,
        "name" text NOT NULL,
        "email" text,
        "section" varchar CHECK( "section" IN ('A1','A2','B1','B2','C1','C2') ) NOT NULL,
        CONSTRAINT "UQ_ae5a1f8e920b04e7ddf367114a9" UNIQUE ("roll_number")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "sessions" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "section" varchar CHECK( "section" IN ('A1','A2','B1','B2','C1','C2') ) NOT NULL,
        "max_marks" integer NOT NULL,
        "status" varchar CHECK( "status" IN ('active','closed') ) NOT NULL DEFAULT ('active'),
        "started_at" text NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        "closed_at" text
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "session_id" integer NOT NULL,
        "student_id" integer NOT NULL,
        "marked_at" text NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        CONSTRAINT "UQ_cb17b7626e1fd2e14ee9ba936b0" UNIQUE ("session_id", "student_id"),
        CONSTRAINT "FK_5940f7beb6d791a618dbf88361e" FOREIGN KEY ("session_id") REFERENCES "sessions" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
        CONSTRAINT "FK_6200532f3ef99f639a27bdcae7f" FOREIGN KEY ("student_id") REFERENCES "students" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "exams" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "title" text NOT NULL,
        "questions" text NOT NULL,
        "share_token" text NOT NULL,
        "created_at" text NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        CONSTRAINT "UQ_2d3f78b5395fb8296da81ada885" UNIQUE ("share_token")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "exam_submissions" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "exam_id" integer NOT NULL,
        "student_id" integer NOT NULL,
        "answers" text NOT NULL,
        "score" real NOT NULL,
        "submitted_at" text NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        CONSTRAINT "UQ_13afea669a593ba9c0bd736d1a5" UNIQUE ("exam_id", "student_id"),
        CONSTRAINT "FK_293938ca834cf72d91473e4a5f4" FOREIGN KEY ("exam_id") REFERENCES "exams" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
        CONSTRAINT "FK_b52f57d3e67fddcdfe67ba9ec19" FOREIGN KEY ("student_id") REFERENCES "students" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
      )
    `);

    // Databases created before the email column existed: add it in place.
    if (!(await queryRunner.hasColumn('students', 'email'))) {
      await queryRunner.query(`ALTER TABLE "students" ADD COLUMN "email" text`);
    }
  }

  // Rolling this back would delete every table and all their data, so it is not supported.
  async down(): Promise<void> {
    throw new Error('InitialSchema is irreversible');
  }
}
