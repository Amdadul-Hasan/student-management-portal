import { expect, it } from 'vitest';
import { generateToken } from '../../backend/src/util/token';

it('generateToken returns 16 base64url characters', () => {
  expect(generateToken()).toMatch(/^[A-Za-z0-9_-]{16}$/);
});

it('generateToken is unique across calls', () => {
  const tokens = new Set(Array.from({ length: 200 }, () => generateToken()));
  expect(tokens.size).toBe(200);
});
