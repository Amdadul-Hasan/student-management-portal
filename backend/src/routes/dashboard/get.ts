import Joi from 'joi';
import { Router } from 'express';
import { attendancePercent, LOW_ATTENDANCE_THRESHOLD, createReply, parseQuestions, type DashboardRow, type LowAttendanceRow, type Section } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { AttendanceEntity, ExamEntity, ExamSubmissionEntity, SessionEntity, StudentEntity } from '../../schemas';

// An unknown section is not an error: it just matches no students.
const querySchema = Joi.object({
  section: Joi.string().allow(''),
}).unknown(true);

const router = Router();

router.get('/dashboard', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error } = querySchema.validate(req.query, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const section = req.query.section as string | undefined;
  const studentRepo = db.getRepository(StudentEntity);
  const students = section
    ? await studentRepo.find({ where: { section: section as Section }, order: { roll_number: 'ASC' } })
    : await studentRepo.find({ order: { section: 'ASC', roll_number: 'ASC' } });

  // One grouped query per number instead of one query per student.
  const sessionRows = await db.getRepository(SessionEntity)
    .createQueryBuilder('s')
    .select('s.section', 'section')
    .addSelect('COUNT(*)', 'c')
    .groupBy('s.section')
    .getRawMany();
  const presentRows = await db.getRepository(AttendanceEntity)
    .createQueryBuilder('a')
    .select('a.student_id', 'student_id')
    .addSelect('COUNT(*)', 'c')
    .groupBy('a.student_id')
    .getRawMany();
  // Alerts count only closed sessions; the main table retains its existing totals.
  const closedSessionRows = await db.getRepository(SessionEntity)
    .createQueryBuilder('s')
    .select('s.section', 'section')
    .addSelect('COUNT(*)', 'c')
    .where('s.status = :status', { status: 'closed' })
    .groupBy('s.section')
    .getRawMany();
  const closedPresentRows = await db.getRepository(AttendanceEntity)
    .createQueryBuilder('a')
    .innerJoin('a.session', 's')
    .select('a.student_id', 'student_id')
    .addSelect('COUNT(*)', 'c')
    .where('s.status = :status', { status: 'closed' })
    .groupBy('a.student_id')
    .getRawMany();
  const closedBySection = new Map(closedSessionRows.map((r) => [r.section, Number(r.c)]));
  const closedByStudent = new Map(closedPresentRows.map((r) => [r.student_id, Number(r.c)]));
  const lowAttendance: LowAttendanceRow[] = [];
  for (const student of students) {
    const percentage = attendancePercent(
      closedBySection.get(student.section) ?? 0,
      closedByStudent.get(student.id) ?? 0,
    );
    if (percentage !== null && percentage < LOW_ATTENDANCE_THRESHOLD) {
      lowAttendance.push({
        student_id: student.id,
        roll_number: student.roll_number,
        name: student.name,
        section: student.section,
        percentage,
      });
    }
  }
  lowAttendance.sort((a, b) => a.percentage - b.percentage || a.roll_number.localeCompare(b.roll_number));

  const scoreRows = await db.getRepository(ExamSubmissionEntity)
    .createQueryBuilder('es')
    .select('es.student_id', 'student_id')
    .addSelect('SUM(es.score)', 'total')
    .groupBy('es.student_id')
    .getRawMany();
  const sessionsBySection = new Map(sessionRows.map((r) => [r.section, Number(r.c)]));
  const presentByStudent = new Map(presentRows.map((r) => [r.student_id, Number(r.c)]));
  const scoreByStudent = new Map(scoreRows.map((r) => [r.student_id, Number(r.total)]));

  const exams = await db.getRepository(ExamEntity).find({ select: { questions: true } });
  const totalPossible = exams.reduce((sum, e) => {
    const questions = parseQuestions(e.questions);

    return sum + questions.reduce((s, q) => s + q.marks, 0);
  }, 0);

  const data: DashboardRow[] = students.map((s) => {
    const sessionsTotal = sessionsBySection.get(s.section) ?? 0;
    const sessionsPresent = presentByStudent.get(s.id) ?? 0;

    return {
      roll_number: s.roll_number,
      name: s.name,
      section: s.section,
      sessions_present: sessionsPresent,
      sessions_total: sessionsTotal,
      attendance_pct: sessionsTotal > 0 ? Math.round((sessionsPresent / sessionsTotal) * 100) : 0,
      total_score: scoreByStudent.get(s.id) ?? 0,
      total_possible: totalPossible,
    };
  });

  return createReply(res, 200, { data: { rows: data, low_attendance: lowAttendance } });
});

export default router;
