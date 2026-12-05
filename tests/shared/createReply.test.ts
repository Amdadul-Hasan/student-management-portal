import { describe, expect, it } from 'vitest';
import { createReply } from 'portal-shared';

function fakeRes() {
  const calls: { status?: number; body?: unknown } = {};
  const res = {
    status(code: number) {
      calls.status = code;
      return {
        json(body: unknown) {
          calls.body = body;
        },
      };
    },
  };
  return { res, calls };
}

describe('createReply', () => {
  it('wraps data in the success envelope for status below 400', () => {
    const { res, calls } = fakeRes();
    const body = createReply(res, 201, { data: { id: 1 } });
    expect(calls.status).toBe(201);
    expect(calls.body).toEqual({ success: true, data: { id: 1 }, error: null });
    expect(body).toBe(calls.body);
  });

  it('keeps falsy data (empty array, 0, null) as a success', () => {
    for (const data of [[], 0, null]) {
      const { res } = fakeRes();
      expect(createReply(res, 200, { data })).toEqual({ success: true, data, error: null });
    }
  });

  it('wraps an error in the failure envelope for status 400 and above', () => {
    for (const status of [400, 404, 500]) {
      const { res, calls } = fakeRes();
      const body = createReply(res, status, { error: 'nope' });
      expect(calls.status).toBe(status);
      expect(calls.body).toEqual({ success: false, data: null, error: 'nope' });
      expect(body).toBe(calls.body);
    }
  });

  it('treats an error payload with a 2xx status as a failure', () => {
    const { res, calls } = fakeRes();
    expect(createReply(res, 200, { error: 'odd' })).toEqual({ success: false, data: null, error: 'odd' });
    expect(calls.status).toBe(200);
  });

  it('treats a data payload with an error status as a failure', () => {
    const { res } = fakeRes();
    expect(createReply(res, 500, { data: 'x' })).toEqual({ success: false, data: null, error: 'Unknown error' });
  });
});
