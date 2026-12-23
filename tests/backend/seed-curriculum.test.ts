import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { createDb } from '../../backend/src/db';
import { LabEntity, MaterialEntity, SemesterEntity } from '../../backend/src/schemas';
import { getActiveSemester } from '../../backend/src/util/semester';
import { seedCurriculum } from '../../backend/src/util/seed-curriculum';
import { insertRow } from './helpers';

let db: DataSource;
let activeSemesterId: number;

beforeEach(async () => {
  db = await createDb(':memory:');
  const active = await getActiveSemester(db);
  if (!active) throw new Error('Expected migration to create an active semester');
  activeSemesterId = active.id;
});

afterEach(async () => {
  await db.destroy();
});

const expectedLabs = [
  {
    number: 1,
    phase: 'Phase 1: Development Foundations',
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
    number: 2,
    phase: 'Phase 1: Development Foundations',
    title: 'Introduction to System Design',
    topics: [
      '- System design fundamentals',
      '- Authentication strategies',
      '- npm workspaces and monorepos',
    ].join('\n'),
  },
  {
    number: 3,
    phase: 'Phase 2: Application Development and Databases',
    title: 'Laravel and System Design',
    topics: [
      '- Laravel fundamentals: controllers, services, middleware, and authentication',
      '- Agentic engineering for application development',
      '- React frontend and Laravel API integration using mock data',
    ].join('\n'),
  },
  {
    number: 4,
    phase: 'Phase 2: Application Development and Databases',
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
    number: 5,
    phase: 'Phase 3: Deployment and DevOps',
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
    number: 6,
    phase: 'Phase 3: Deployment and DevOps',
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
    number: 7,
    phase: 'Phase 4: Production Readiness and Final Launch',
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

describe('seedCurriculum', () => {
  it('inserts 7 labs across 4 phases with exact titles and topics', async () => {
    const inserted = await seedCurriculum(db, activeSemesterId);
    expect(inserted).toBe(7);

    const labs = await db.getRepository(LabEntity).find({
      where: { semester_id: activeSemesterId },
      order: { number: 'ASC' },
    });

    expect(labs).toHaveLength(7);

    const phaseCounts = new Map<string, number>();
    for (const lab of labs) {
      phaseCounts.set(lab.phase, (phaseCounts.get(lab.phase) ?? 0) + 1);
    }
    expect(Object.fromEntries(phaseCounts)).toEqual({
      'Phase 1: Development Foundations': 2,
      'Phase 2: Application Development and Databases': 2,
      'Phase 3: Deployment and DevOps': 2,
      'Phase 4: Production Readiness and Final Launch': 1,
    });

    expect(
      labs.map((lab) => ({
        number: lab.number,
        phase: lab.phase,
        title: lab.title,
        topics: lab.topics,
      })),
    ).toEqual(expectedLabs);
  });

  it('preserves nested markdown bullets in Labs 6 and 7', async () => {
    await seedCurriculum(db, activeSemesterId);
    const repo = db.getRepository(LabEntity);

    const lab6 = await repo.findOneByOrFail({ semester_id: activeSemesterId, number: 6 });
    expect(lab6.topics).toContain(
      '- Caching strategies:\n  - Browser caching\n  - CDN caching\n  - Server-side caching\n  - Database caching',
    );

    const lab7 = await repo.findOneByOrFail({ semester_id: activeSemesterId, number: 7 });
    expect(lab7.topics).toContain(
      '- Common web vulnerabilities:\n  - Cross-Site Scripting (XSS)\n  - Cross-Site Request Forgery (CSRF)\n  - SQL Injection',
    );
  });

  it('excludes Student Activities, leaves week null, and creates no materials', async () => {
    await seedCurriculum(db, activeSemesterId);

    const labs = await db.getRepository(LabEntity).findBy({ semester_id: activeSemesterId });
    for (const lab of labs) {
      expect(lab.week).toBeNull();
      expect(lab.topics.toLowerCase()).not.toContain('student activities');
      expect(lab.topics).not.toContain('Fork an open-source project');
      expect(lab.topics).not.toContain('Complete Soft Checkpoint 1');
      expect(lab.topics).not.toContain('Complete a lab exam and viva');
      expect(lab.topics).not.toContain('Finalize the project and prepare for launch');
    }

    expect(await db.getRepository(MaterialEntity).count()).toBe(0);
  });

  it('is idempotent and returns 0 on a second run without creating duplicates', async () => {
    const firstInserted = await seedCurriculum(db, activeSemesterId);
    const secondInserted = await seedCurriculum(db, activeSemesterId);

    expect(firstInserted).toBe(7);
    expect(secondInserted).toBe(0);
    expect(await db.getRepository(LabEntity).countBy({ semester_id: activeSemesterId })).toBe(7);
  });

  it('preserves instructor edits when re-run', async () => {
    await seedCurriculum(db, activeSemesterId);
    const repo = db.getRepository(LabEntity);

    await repo.update(
      { semester_id: activeSemesterId, number: 3 },
      { title: 'Updated Lab 3 Title', topics: '- Custom instructor topic', week: 4 },
    );

    const secondInserted = await seedCurriculum(db, activeSemesterId);
    expect(secondInserted).toBe(0);

    const lab3 = await repo.findOneByOrFail({ semester_id: activeSemesterId, number: 3 });
    expect(lab3.title).toBe('Updated Lab 3 Title');
    expect(lab3.topics).toBe('- Custom instructor topic');
    expect(lab3.week).toBe(4);
  });

  it('seeds independent curriculum rows for different semesters', async () => {
    const otherSemesterId = await insertRow(db, SemesterEntity, { term: 'Fall', year: 2100 });

    const firstCount = await seedCurriculum(db, activeSemesterId);
    const secondCount = await seedCurriculum(db, otherSemesterId);

    expect(firstCount).toBe(7);
    expect(secondCount).toBe(7);

    const repo = db.getRepository(LabEntity);
    expect(await repo.countBy({ semester_id: activeSemesterId })).toBe(7);
    expect(await repo.countBy({ semester_id: otherSemesterId })).toBe(7);
    expect(await repo.count()).toBe(14);
  });

  it('throws an error for an unknown semester id and inserts no labs', async () => {
    await expect(seedCurriculum(db, 9999)).rejects.toThrow(/Semester 9999 not found/);
    expect(await db.getRepository(LabEntity).count()).toBe(0);
  });

  it('re-inserts only a deleted lab and leaves the other six unchanged', async () => {
    await seedCurriculum(db, activeSemesterId);
    const repo = db.getRepository(LabEntity);

    const beforeLabs = await repo.find({
      where: { semester_id: activeSemesterId },
      order: { number: 'ASC' },
    });
    const otherSixBefore = beforeLabs.filter((lab) => lab.number !== 4);

    await repo.delete({ semester_id: activeSemesterId, number: 4 });
    expect(await repo.countBy({ semester_id: activeSemesterId })).toBe(6);

    const inserted = await seedCurriculum(db, activeSemesterId);
    expect(inserted).toBe(1);

    const afterLabs = await repo.find({
      where: { semester_id: activeSemesterId },
      order: { number: 'ASC' },
    });
    expect(afterLabs).toHaveLength(7);

    const lab4 = afterLabs.find((lab) => lab.number === 4)!;
    expect({
      number: lab4.number,
      phase: lab4.phase,
      title: lab4.title,
      topics: lab4.topics,
    }).toEqual(expectedLabs[3]);
    expect(lab4.week).toBeNull();

    const otherSixAfter = afterLabs.filter((lab) => lab.number !== 4);
    expect(otherSixAfter).toEqual(otherSixBefore);
  });
});
