export function checkpointMaxTotal(items: { max_marks: number }[]): number {
  return items.reduce((total, item) => total + item.max_marks, 0);
}
