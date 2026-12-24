import { MigrationInterface, QueryRunner, Table } from "typeorm";

export class AddEnrollments1798117026257 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const fk = (column: string, table: string) => ({
      columnNames: [column],
      referencedTableName: table,
      referencedColumnNames: ["id"],
    });

    await queryRunner.createTable(
      new Table({
        name: "enrollments",
        columns: [
          {
            name: "id",
            type: "integer",
            isPrimary: true,
            isGenerated: true,
            generationStrategy: "increment",
          },
          { name: "student_id", type: "integer" },
          { name: "semester_id", type: "integer" },
          { name: "section_id", type: "integer" },
        ],
        uniques: [{ columnNames: ["student_id", "semester_id"] }],
        foreignKeys: [
          { ...fk("student_id", "students"), onDelete: "CASCADE" },
          fk("semester_id", "semesters"),
          fk("section_id", "sections"),
        ],
      }),
    );
    await queryRunner.query(`
      INSERT INTO enrollments (student_id, semester_id, section_id)
      SELECT students.id, sections.semester_id, sections.id
      FROM students
      JOIN sections ON sections.name = students.section
        AND sections.semester_id = (SELECT MIN(id) FROM semesters)
    `);

    const [{ missing }] = await queryRunner.query(`
      SELECT (SELECT COUNT(*) FROM students) - (SELECT COUNT(*) FROM enrollments) AS missing
    `);
    if (Number(missing) !== 0) {
      throw new Error(`${missing} student(s) have no matching section`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // students.section was never changed, so dropping the table restores the original state.
    await queryRunner.dropTable("enrollments");
  }
}
