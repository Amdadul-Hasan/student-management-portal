import type { Router } from 'express';
import type { Knex } from 'knex';
import authRoutes from './auth/index';
import studentsRoutes from './students/index';
import sessionsRoutes from './sessions/index';
import attendanceRoutes from './attendance/index';
import examsRoutes from './exams/index';
import dashboardRoutes from './dashboard/index';

// Every entity router is mounted under '/api' by app.ts.
export function createRouters(db: Knex): Router[] {
  return [
    authRoutes(db),
    studentsRoutes(db),
    sessionsRoutes(db),
    attendanceRoutes(db),
    examsRoutes(db),
    dashboardRoutes(db),
  ];
}
