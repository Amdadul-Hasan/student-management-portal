import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { authenticate, requireAdmin } from '../../backend/src/middleware/auth';

function fakeReq(session?: { is_admin?: unknown }, user?: { is_admin: boolean }) {
  return { session, user } as unknown as Request;
}

function fakeRes() {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  return { res: { status } as unknown as Response, status, json };
}

describe('authenticate', () => {
  it('sets is_admin true from an admin session', () => {
    const req = fakeReq({ is_admin: true });
    const next = vi.fn();
    authenticate(req, {} as Response, next as NextFunction);
    expect(req.user).toEqual({ is_admin: true });
    expect(next).toHaveBeenCalledOnce();
  });

  it('sets is_admin false for a session without the flag', () => {
    const req = fakeReq({});
    authenticate(req, {} as Response, vi.fn());
    expect(req.user).toEqual({ is_admin: false });
  });

  it('sets is_admin false when there is no session at all', () => {
    const req = fakeReq(undefined);
    authenticate(req, {} as Response, vi.fn());
    expect(req.user).toEqual({ is_admin: false });
  });

  it('always yields a boolean', () => {
    const req = fakeReq({ is_admin: 1 });
    authenticate(req, {} as Response, vi.fn());
    expect(req.user.is_admin).toBe(true);
  });
});

describe('requireAdmin', () => {
  it('replies 401 with the failure envelope for a non-admin', () => {
    const { res, status, json } = fakeRes();
    const next = vi.fn();
    requireAdmin(fakeReq(undefined, { is_admin: false }), res, next as NextFunction);
    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ success: false, data: null, error: 'Not authenticated' });
    expect(next).not.toHaveBeenCalled();
  });

  it('calls next and sends nothing for an admin', () => {
    const { res, status } = fakeRes();
    const next = vi.fn();
    requireAdmin(fakeReq(undefined, { is_admin: true }), res, next as NextFunction);
    expect(next).toHaveBeenCalledOnce();
    expect(status).not.toHaveBeenCalled();
  });
});
