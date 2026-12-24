import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAssignmentSubmissions1797702735386 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "assignment_submissions" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "assignment_id" integer NOT NULL,
        "student_id" integer,
        "team_id" integer,
        "url" text,
        "file_path" text,
        "submitted_at" text NOT NULL,
        "penalty_percent" real NOT NULL DEFAULT (0),
        "marks" real,
        "feedback" text,
        CONSTRAINT "CHK_assignment_submission_owner" CHECK ((student_id IS NOT NULL AND team_id IS NULL) OR (student_id IS NULL AND team_id IS NOT NULL)),
        CONSTRAINT "UQ_assignment_student" UNIQUE ("assignment_id", "student_id"),
        CONSTRAINT "UQ_assignment_team" UNIQUE ("assignment_id", "team_id"),
        CONSTRAINT "FK_assignment_submission_assignment" FOREIGN KEY ("assignment_id") REFERENCES "assignments" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_assignment_submission_student" FOREIGN KEY ("student_id") REFERENCES "students" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "assignment_submissions"`);
  }
}
