import type { MigrationInterface, QueryRunner } from 'typeorm';

// Tags every exam with a semester: new exams get the active semester, existing
// exams are backfilled with the first semester.
export class AddExamSemester1797776143074 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('exams', 'semester_id'))) {
      await queryRunner.query(`ALTER TABLE "exams" ADD COLUMN "semester_id" integer REFERENCES "semesters"("id")`);
    }

    // Backfill every existing exam with the first semester's id so none is left null.
    await queryRunner.query(
      `UPDATE "exams" SET "semester_id" = (SELECT MIN("id") FROM "semesters") WHERE "semester_id" IS NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('exams', 'semester_id'))) {
      return;
    }

    // SQLite cannot DROP COLUMN a column that carries a foreign key, so rebuild
    // the table without semester_id.
    await queryRunner.query(`
      CREATE TABLE "exams_new" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "title" text NOT NULL,
        "questions" text NOT NULL,
        "starts_at" text,
        "ends_at" text,
        "story" text,
        "share_token" text NOT NULL UNIQUE,
        "created_at" text NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      )
    `);
    await queryRunner.query(`
      INSERT INTO "exams_new" ("id", "title", "questions", "starts_at", "ends_at", "story", "share_token", "created_at")
      SELECT "id", "title", "questions", "starts_at", "ends_at", "story", "share_token", "created_at" FROM "exams"
    `);
    await queryRunner.query(`DROP TABLE "exams"`);
    await queryRunner.query(`ALTER TABLE "exams_new" RENAME TO "exams"`);
  }
}
