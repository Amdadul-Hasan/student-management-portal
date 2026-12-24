import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSections1797701422193 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "sections" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "semester_id" integer NOT NULL,
        "name" text NOT NULL,
        CONSTRAINT "UQ_ad88c326d8633e591fb6beb7dce" UNIQUE ("semester_id", "name"),
        CONSTRAINT "FK_68784f7133b556971c2d17a317a" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
      )
    `);

    const rows: { id: number }[] = await queryRunner.query(
      `SELECT "id" FROM "semesters" ORDER BY "id" ASC LIMIT 1`,
    );
    const semester = rows[0];
    if (!semester) {
      throw new Error('AddSections: no semester found; cannot create sections without a semester');
    }

    for (const name of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) {
      await queryRunner.query(`INSERT INTO "sections" ("semester_id", "name") VALUES (?, ?)`, [semester.id, name]);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "sections"`);
  }
}
