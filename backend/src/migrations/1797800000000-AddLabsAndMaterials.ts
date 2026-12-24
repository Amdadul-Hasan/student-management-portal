import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLabsAndMaterials1797800000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "labs" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "semester_id" integer NOT NULL,
        "phase" text NOT NULL,
        "number" integer NOT NULL,
        "title" text NOT NULL,
        "topics" text NOT NULL DEFAULT (''),
        "week" integer,
        UNIQUE ("semester_id", "number"),
        FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "materials" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "lab_id" integer,
        "category" text NOT NULL,
        "title" text NOT NULL,
        "url" text NOT NULL,
        "position" integer NOT NULL,
        FOREIGN KEY ("lab_id") REFERENCES "labs" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "materials"`);
    await queryRunner.query(`DROP TABLE "labs"`);
  }
}
