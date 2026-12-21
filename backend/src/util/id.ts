// Invalid or oversized ids map to 0. Row ids start at 1, so the route returns its usual 404.
export function toId(value: string | string[]): number {
  const text = String(value);
  if (!/^\d+$/.test(text)) return 0;

  const id = Number(text);
  return Number.isSafeInteger(id) ? id : 0;
}
