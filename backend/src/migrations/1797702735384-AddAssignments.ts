import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddAssignments1797702735384 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "assignments" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "semester_id" integer NOT NULL,
        "title" text NOT NULL,
        "description" text NOT NULL DEFAULT (''),
        "due_at" text NOT NULL,
        "max_marks" integer NOT NULL,
        "is_team" boolean NOT NULL DEFAULT (0),
        "submission_type" varchar CHECK( "submission_type" IN ('link','file') ) NOT NULL DEFAULT ('link'),
        "created_at" text NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "assignments"`);
  }
}
