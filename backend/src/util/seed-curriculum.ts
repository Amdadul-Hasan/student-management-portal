import type { DataSource } from 'typeorm';
import { LabEntity, SemesterEntity } from '../schemas';

interface CurriculumLabSeed {
  phase: string;
  number: number;
  title: string;
  topics: string;
}

// Topics-only curriculum sourced from context.md (Student Activities intentionally excluded).
const CURRICULUM_LABS: CurriculumLabSeed[] = [
  {
    phase: 'Phase 1: Development Foundations',
    number: 1,
    title: 'Modern Developer Workflow',
    topics: [
      '- Introduction to modern development workflows',
      '- Version control with Git: issues, branches, pull requests, and project management',
      '- React crash course',
      '- PHP basics',
      '- AI coding assistants: skills, rules, vibe coding vs. agentic engineering',
    ].join('\n'),
  },
  {
    phase: 'Phase 1: Development Foundations',
    number: 2,
    title: 'Introduction to System Design',
    topics: [
      '- System design fundamentals',
      '- Authentication strategies',
      '- npm workspaces and monorepos',
    ].join('\n'),
  },
  {
    phase: 'Phase 2: Application Development and Databases',
    number: 3,
    title: 'Laravel and System Design',
    topics: [
      '- Laravel fundamentals: controllers, services, middleware, and authentication',
      '- Agentic engineering for application development',
      '- React frontend and Laravel API integration using mock data',
    ].join('\n'),
  },
  {
    phase: 'Phase 2: Application Development and Databases',
    number: 4,
    title: 'Containerization and Databases',
    topics: [
      '- Introduction to MySQL and ORM',
      '- Manual database creation before using ORM',
      '- Laravel migrations',
      '- Database design using DDL diagrams',
      '- Containerization platforms',
      '- Containerizing MySQL and artifact management',
    ].join('\n'),
  },
  {
    phase: 'Phase 3: Deployment and DevOps',
    number: 5,
    title: 'Introduction to DevOps',
    topics: [
      '- VPS management',
      '- Process management with PM2',
      '- Nginx reverse proxy and load balancing',
      '- GitHub Actions and CI/CD',
      '- Automated deployments to VPS',
      '- DNS records and SSL',
      '- Essential Linux commands',
      '- SSH fundamentals and recap',
    ].join('\n'),
  },
  {
    phase: 'Phase 3: Deployment and DevOps',
    number: 6,
    title: 'Scaling Systems',
    topics: [
      '- Application monitoring and logs',
      '- PM2 monitoring and process management',
      '- Stress testing with Apache Bench',
      '- System scaling fundamentals',
      '- Caching strategies:',
      '  - Browser caching',
      '  - CDN caching',
      '  - Server-side caching',
      '  - Database caching',
    ].join('\n'),
  },
  {
    phase: 'Phase 4: Production Readiness and Final Launch',
    number: 7,
    title: 'Advanced System Design and Production Readiness',
    topics: [
      '- Scaling systems',
      '- Common web vulnerabilities:',
      '  - Cross-Site Scripting (XSS)',
      '  - Cross-Site Request Forgery (CSRF)',
      '  - SQL Injection',
      '- Message queues',
      '- Reliability and availability',
    ].join('\n'),
  },
];

export async function seedCurriculum(db: DataSource, semesterId: number): Promise<number> {
  // Check semester existence explicitly because SQLite's INSERT OR IGNORE swallows
  // FOREIGN KEY errors as well as UNIQUE conflicts.
  if (!(await db.getRepository(SemesterEntity).existsBy({ id: semesterId }))) {
    throw new Error(`Semester ${semesterId} not found`);
  }

  const repo = db.getRepository(LabEntity);
  const beforeCount = await repo.countBy({ semester_id: semesterId });

  const rows = CURRICULUM_LABS.map((lab) => ({
    semester_id: semesterId,
    phase: lab.phase,
    number: lab.number,
    title: lab.title,
    topics: lab.topics,
    week: null,
  }));

  // .orIgnore() relies on the UNIQUE(semester_id, number) constraint so re-running
  // skips existing labs and never overwrites titles, topics, or weeks edited by the instructor.
  await repo.createQueryBuilder().insert().values(rows).orIgnore().execute();

  const afterCount = await repo.countBy({ semester_id: semesterId });
  return afterCount - beforeCount;
}
