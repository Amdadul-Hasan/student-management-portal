import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUsers1797849559210 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "google_sub" text NOT NULL,
        "email" text NOT NULL,
        "name" text NOT NULL,
        "role" varchar CHECK( "role" IN ('admin','student') ) NOT NULL DEFAULT ('student'),
        "student_id" integer,
        "created_at" text NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        CONSTRAINT "UQ_68b61ba0fb359b93b517cf1073d" UNIQUE ("google_sub"),
        CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"),
        CONSTRAINT "UQ_4bcc4fd204f448ad671c0747ab4" UNIQUE ("student_id"),
        CONSTRAINT "FK_4bcc4fd204f448ad671c0747ab4" FOREIGN KEY ("student_id") REFERENCES "students" ("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
