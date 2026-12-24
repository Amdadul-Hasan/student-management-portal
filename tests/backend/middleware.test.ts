import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import type { AuthUser } from '../../shared/src/types/auth';
import { authenticate, requireAdmin, requireSignedIn } from '../../backend/src/middleware/auth';

function fakeReq(session?: Record<string, unknown>, user?: AuthUser) {
  return { session, user } as unknown as Request;
}

function fakeRes() {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  return { res: { status } as unknown as Response, status, json };
}

describe('authenticate', () => {
  it.each([
    ['an admin session', { role: 'admin' }, { role: 'admin', user_id: null }],
    ['a student session', { role: 'student', user_id: 5 }, { role: 'student', user_id: 5 }],
    ['an empty session', {}, { role: null, user_id: null }],
    ['no session', undefined, { role: null, user_id: null }],
    ['unknown values', { role: 'Admin', user_id: '5' }, { role: null, user_id: null }],
    ['a legacy is_admin session', { is_admin: true }, { role: null, user_id: null }],
  ])('builds req.user from %s', (_name, session, expected) => {
    const req = fakeReq(session);
    const next = vi.fn();

    authenticate(req, {} as Response, next as NextFunction);

    expect(req.user).toEqual(expected);
    expect(next).toHaveBeenCalledOnce();
  });
});

describe('requireAdmin', () => {
  it.each(['student', null] as const)('replies 401 with the failure envelope for role %s', (role) => {
    const { res, status, json } = fakeRes();
    const next = vi.fn();
    requireAdmin(fakeReq(undefined, { role, user_id: null }), res, next as NextFunction);
    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ success: false, data: null, error: 'Not authenticated' });
    expect(next).not.toHaveBeenCalled();
  });

  it('calls next and sends nothing for an admin', () => {
    const { res, status } = fakeRes();
    const next = vi.fn();
    requireAdmin(fakeReq(undefined, { role: 'admin', user_id: null }), res, next as NextFunction);
    expect(next).toHaveBeenCalledOnce();
    expect(status).not.toHaveBeenCalled();
  });
});

describe('requireSignedIn', () => {
  it('replies 401 with the failure envelope when role is null', () => {
    const { res, status, json } = fakeRes();
    const next = vi.fn();
    requireSignedIn(fakeReq(undefined, { role: null, user_id: null }), res, next as NextFunction);
    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ success: false, data: null, error: 'Not authenticated' });
    expect(next).not.toHaveBeenCalled();
  });

  it.each(['admin', 'student'] as const)('calls next and sends nothing for role %s', (role) => {
    const { res, status } = fakeRes();
    const next = vi.fn();
    requireSignedIn(fakeReq(undefined, { role, user_id: role === 'student' ? 5 : null }), res, next as NextFunction);
    expect(next).toHaveBeenCalledOnce();
    expect(status).not.toHaveBeenCalled();
  });
});
