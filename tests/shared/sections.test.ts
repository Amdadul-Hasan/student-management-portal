import { expect, it } from 'vitest';
import { SECTIONS } from 'portal-shared';

it('SECTIONS lists the six course sections', () => {
  expect([...SECTIONS]).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
});
