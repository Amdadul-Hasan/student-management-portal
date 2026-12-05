export const SECTIONS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

export type Section = (typeof SECTIONS)[number];
