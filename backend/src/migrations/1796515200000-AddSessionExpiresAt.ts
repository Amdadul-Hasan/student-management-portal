import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSessionExpiresAt1796515200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('sessions', 'expires_at'))) {
      await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "expires_at" text`);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "expires_at"`);
  }
}
