// Route ids arrive as strings. Anything that is not a plain integer maps to 0, which matches
// no row (ids start at 1), so the route answers its usual 404 instead of a NaN reaching the query.
export function toId(value: string | string[]): number {
  const id = String(value);

  return /^\d+$/.test(id) ? Number(id) : 0;
}
