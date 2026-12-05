import type { MigrationInterface, QueryRunner } from 'typeorm';

// Optional time limit per exam, and when each student started it (to enforce the limit on submit).
export class AddExamTimer1796774400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('exams', 'duration_minutes'))) {
      await queryRunner.query(`ALTER TABLE "exams" ADD COLUMN "duration_minutes" integer`);
    }

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "exam_attempts" (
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

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "exam_attempts"`);
    await queryRunner.query(`ALTER TABLE "exams" DROP COLUMN "duration_minutes"`);
  }
}
