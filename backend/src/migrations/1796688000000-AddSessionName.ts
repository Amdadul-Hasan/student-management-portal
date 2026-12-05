import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSessionName1796688000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('sessions', 'name'))) {
      await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "name" text`);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "name"`);
  }
}
