import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStudentUsers1797700000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "google_sub" text NOT NULL,
        "email" text NOT NULL,
        "name" text NOT NULL,
        "student_id" integer UNIQUE,
        CONSTRAINT "UQ_users_google_sub" UNIQUE ("google_sub"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "FK_users_student_id" FOREIGN KEY ("student_id") REFERENCES "students" ("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
