import { expect, type APIRequestContext, type APIResponse, type Browser, type Locator, type Page } from '@playwright/test';
import { WEB_URL } from './ports';

type Section = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
interface NewQuestion { question: string; options: string[]; answer: number; marks: number }

// Playwright's request fixture should inherit baseURL from config, but being explicit
// keeps these helpers reliable regardless of how the APIRequestContext was created.
const BASE = WEB_URL;

// Unwrap the { success, data, error } envelope.
async function data<T>(res: APIResponse): Promise<T> {
  const body = await res.json();
  expect(body.success, JSON.stringify(body)).toBe(true);
  return body.data as T;
}

// A browser context with no login, like a student's phone.
export async function publicPage(browser: Browser, baseURL: string | undefined): Promise<Page> {
  const context = await browser.newContext({ baseURL: baseURL ?? BASE, storageState: { cookies: [], origins: [] } });
  return context.newPage();
}

function apiUrl(path: string): string {
  return path.startsWith('http') ? path : `${BASE}${path}`;
}

// Idempotent: 409 (roll number already exists) is fine.
export async function seedStudent(request: APIRequestContext, roll_number: string, name: string, section: Section) {
  const res = await request.post(apiUrl('/api/students'), { data: { roll_number, name, section } });
  expect([201, 409], await res.text()).toContain(res.status());
}

// Only one session can be active at a time, so specs start from a clean slate.
export async function closeActiveSessions(request: APIRequestContext) {
  const sessions = await data<{ id: number; status: string }[]>(await request.get(apiUrl('/api/sessions')));
  for (const s of sessions.filter((x) => x.status === 'active')) {
    await data(await request.patch(apiUrl(`/api/sessions/${s.id}/close`)));
  }
}

export async function startSession(request: APIRequestContext, section: Section, max_marks = 10) {
  return data<{ id: number }>(await request.post(apiUrl('/api/sessions'), { data: { section, max_marks } }));
}

export async function markAttendance(request: APIRequestContext, roll_number: string) {
  await data(await request.post(apiUrl('/api/attendance/mark'), { data: { roll_number } }));
}

export async function createExam(request: APIRequestContext, title: string, questions: NewQuestion[]) {
  const starts_at = new Date(Date.now() - 60_000).toISOString();
  const ends_at = new Date(Date.now() + 60 * 60_000).toISOString();

  return data<{ id: number; share_token: string }>(await request.post(apiUrl('/api/exams'), { data: { title, questions, starts_at, ends_at } }));
}

export async function submitExam(request: APIRequestContext, token: string, roll_number: string, answers: number[]) {
  return data<{ score: number; max_score: number }>(
    await request.post(apiUrl(`/api/exams/${token}/submit`), { data: { roll_number, answers } }),
  );
}

// Pick an option in the custom Select (not a native <select>).
export async function selectOption(scope: Page | Locator, label: string, option: string) {
  await scope.getByRole('button', { name: label, exact: true }).click();
  await scope.getByRole('option', { name: option, exact: true }).click();
}
