import type { MigrationInterface, QueryRunner } from 'typeorm';

// Exams open and close at fixed times for everyone, replacing the per-student duration.
// Old exams keep null times, which means open on that side.
export class ExamWindow1796947200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('exams', 'starts_at'))) {
      await queryRunner.query(`ALTER TABLE "exams" ADD COLUMN "starts_at" text`);
    }

    if (!(await queryRunner.hasColumn('exams', 'ends_at'))) {
      await queryRunner.query(`ALTER TABLE "exams" ADD COLUMN "ends_at" text`);
    }

    if (await queryRunner.hasColumn('exams', 'duration_minutes')) {
      await queryRunner.query(`ALTER TABLE "exams" DROP COLUMN "duration_minutes"`);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "exams" ADD COLUMN "duration_minutes" integer`);
    await queryRunner.query(`ALTER TABLE "exams" DROP COLUMN "ends_at"`);
    await queryRunner.query(`ALTER TABLE "exams" DROP COLUMN "starts_at"`);
  }
}
