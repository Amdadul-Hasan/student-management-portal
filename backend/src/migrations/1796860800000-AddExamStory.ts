import type { MigrationInterface, QueryRunner } from 'typeorm';

// Optional markdown story shown beside the questions while a student takes the exam.
export class AddExamStory1796860800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('exams', 'story'))) {
      await queryRunner.query(`ALTER TABLE "exams" ADD COLUMN "story" text`);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "exams" DROP COLUMN "story"`);
  }
}
