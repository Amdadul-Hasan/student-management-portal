import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCheckpoints1797868982063 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "checkpoints" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "semester_id" integer NOT NULL,
        "name" text NOT NULL,
        "position" integer NOT NULL,
        FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "rubric_items" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "checkpoint_id" integer NOT NULL,
        "name" text NOT NULL,
        "max_marks" real NOT NULL,
        "position" integer NOT NULL,
        FOREIGN KEY ("checkpoint_id") REFERENCES "checkpoints" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "checkpoint_marks" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "rubric_item_id" integer NOT NULL,
        "student_id" integer NOT NULL,
        "marks" real NOT NULL,
        UNIQUE ("rubric_item_id", "student_id"),
        FOREIGN KEY ("rubric_item_id") REFERENCES "rubric_items" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("student_id") REFERENCES "students" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "checkpoint_comments" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "checkpoint_id" integer NOT NULL,
        "student_id" integer NOT NULL,
        "comment" text NOT NULL,
        UNIQUE ("checkpoint_id", "student_id"),
        FOREIGN KEY ("checkpoint_id") REFERENCES "checkpoints" ("id") ON DELETE CASCADE,
        FOREIGN KEY ("student_id") REFERENCES "students" ("id") ON DELETE CASCADE
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "checkpoint_comments"`);
    await queryRunner.query(`DROP TABLE "checkpoint_marks"`);
    await queryRunner.query(`DROP TABLE "rubric_items"`);
    await queryRunner.query(`DROP TABLE "checkpoints"`);
  }
}
