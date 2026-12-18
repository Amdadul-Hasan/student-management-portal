import type { Question } from '../types/exam';

// Parses stored exam questions JSON and defaults legacy questions without a type to 'single'.
export function parseQuestions(json: string): Question[] {
  const raw = JSON.parse(json) as Array<Omit<Question, 'type'> & { type?: Question['type'] }>;
  return raw.map((q) => (q.type ? (q as Question) : ({ ...q, type: 'single' } as Question)));
}
