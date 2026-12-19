import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSemesters1797616335384 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
      CREATE TABLE "semesters" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "term" varchar CHECK( "term" IN ('Fall','Spring') ) NOT NULL,
        "year" integer NOT NULL,
        "is_active" boolean NOT NULL DEFAULT (0),
        "is_archived" boolean NOT NULL DEFAULT (0),
        "created_at" text NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        UNIQUE ("term", "year")
      )
    `);

    const now = new Date();
    const term = now.getMonth() < 6 ? 'Spring' : 'Fall';
    const year = now.getFullYear();
    await queryRunner.query(
      `INSERT INTO "semesters" ("term", "year", "is_active") VALUES (?, ?, 1)`,
      [term, year],
    );

    }

    public async down(queryRunner: QueryRunner): Promise<void> {
          await queryRunner.query(`DROP TABLE "semesters"`);
    }

}
