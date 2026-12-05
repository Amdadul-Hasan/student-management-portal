import type { MigrationInterface, QueryRunner } from 'typeorm';

// exam_attempts only existed for the per-student duration check, and its foreign key to students would block student deletes.
export class DropExamAttempts1797033600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "exam_attempts"`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "exam_attempts" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "exam_id" integer NOT NULL,
        "student_id" integer NOT NULL,
        "started_at" text NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        UNIQUE ("exam_id", "student_id"),
        FOREIGN KEY ("exam_id") REFERENCES "exams" ("id"),
        FOREIGN KEY ("student_id") REFERENCES "students" ("id")
      )
    `);
  }
}
