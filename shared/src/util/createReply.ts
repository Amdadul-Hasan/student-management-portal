import type { ApiResponse } from '../types/api';

// Structural type so this works with Express and any other framework.
export interface ReplyTarget {
  status(code: number): { json(body: unknown): unknown };
}

// Single exit for every HTTP response: wraps payloads in the ApiResponse envelope.
export function createReply<T>(
  res: ReplyTarget,
  status: number,
  payload: { data: T } | { error: string },
): ApiResponse<T> {
  const body: ApiResponse<T> =
    status < 400 && 'data' in payload
      ? { success: true, data: payload.data, error: null }
      : { success: false, data: null, error: 'error' in payload ? payload.error : 'Unknown error' };
  res.status(status).json(body);
  return body;
}
