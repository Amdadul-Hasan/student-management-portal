import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAssignmentLatePolicy1797702735385 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "assignments"
      ADD COLUMN "late_penalty_percent_per_day" real NOT NULL DEFAULT (0)
    `);
    await queryRunner.query(`
      ALTER TABLE "assignments"
      ADD COLUMN "hard_cutoff_at" text
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "assignments" DROP COLUMN "hard_cutoff_at"`);
    await queryRunner.query(`ALTER TABLE "assignments" DROP COLUMN "late_penalty_percent_per_day"`);
  }
}
