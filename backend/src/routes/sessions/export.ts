import { Router } from 'express';
import writeXlsxFile from 'write-excel-file/node';
import { attendanceMarks, createReply, type Session } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { AttendanceEntity, SessionEntity, StudentEntity } from '../../schemas';
import { closeExpiredSessions } from '../../util/active-session';
import { toId } from '../../util/id';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// DB timestamps are UTC 'YYYY-MM-DD HH:MM:SS'.
const parseUtc = (utc: string) => new Date(utc.replace(' ', 'T') + 'Z');

const router = Router();

// Every student in the session's section, sorted by roll number. Absent students get 0 marks and no submittedAt.
// Late attendance loses marks, see attendanceMarks().
router.get('/sessions/:id/export', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  await closeExpiredSessions(db);

  const session: Session | null = await db.getRepository(SessionEntity).findOneBy({ id: toId(req.params.id) });

  if (!session) return createReply(res, 404, { error: 'Session not found' });

  const students: { roll_number: string; name: string; marked_at: string | null }[] = await db.getRepository(StudentEntity)
    .createQueryBuilder('s')
    .leftJoin(AttendanceEntity, 'a', 'a.student_id = s.id AND a.session_id = :sessionId', { sessionId: session.id })
    .where('s.section = :section', { section: session.section })
    .select('s.roll_number', 'roll_number')
    .addSelect('s.name', 'name')
    .addSelect('a.marked_at', 'marked_at')
    .getRawMany();

  // Roll numbers are text, so sort them as numbers here ('2' before '12313').
  students.sort((a, b) => a.roll_number.localeCompare(b.roll_number, undefined, { numeric: true }));

  const startedAt = parseUtc(session.started_at).getTime();
  const header = ['roll', 'marks', 'submittedAt'].map((value) => ({ value, fontWeight: 'bold' as const }));
  const rows = students.map((s) => {
    const markedAt = s.marked_at ? parseUtc(s.marked_at) : null;
    const marks = markedAt ? attendanceMarks(session.max_marks, (markedAt.getTime() - startedAt) / 60000) : 0;

    return [
      { value: s.roll_number },
      { value: marks, type: Number },
      { value: markedAt ? markedAt.toISOString() : '' },
    ];
  });
  const buffer = await writeXlsxFile([header, ...rows], {
    sheet: 'Attendance',
    columns: [{ width: 16 }, { width: 10 }, { width: 24 }],
  }).toBuffer();

  res.setHeader('Content-Type', XLSX_TYPE);
  res.setHeader('Content-Disposition', `attachment; filename="attendance-${session.section}-${session.started_at.slice(0, 10)}.xlsx"`);

  return res.send(buffer);
});

export default router;
