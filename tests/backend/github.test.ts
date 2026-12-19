import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GithubError, githubGet, githubRepoPath } from '../../backend/src/util/github';

const token = 'fake-test-credential';
const path = '/repos/example/project';

beforeEach(() => {
  vi.stubEnv('GITHUB_TOKEN', token);
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('sends an authenticated GET to GitHub and returns parsed JSON', async () => {
  vi.mocked(fetch).mockResolvedValue(Response.json({ id: 42 }));
  await expect(githubGet(path)).resolves.toEqual({ id: 42 });

  const [url, options] = vi.mocked(fetch).mock.calls[0];
  expect(url).toBe('https://api.github.com/repos/example/project');
  expect(options?.method).toBe('GET');
  expect(options?.redirect).toBe('error');
  expect(options?.signal).toBeInstanceOf(AbortSignal);
  const headers = new Headers(options?.headers);
  expect(headers.get('Authorization') === `Bearer ${token}`).toBe(true);
  expect(headers.get('Accept')).toBe('application/vnd.github+json');
  expect(headers.get('X-GitHub-Api-Version')).toBe('2022-11-28');
  expect(headers.get('User-Agent')).toBe('student-portal');
});

it.each([undefined, '', '  '])('skips fetch without a configured token', async value => {
  vi.stubEnv('GITHUB_TOKEN', value);
  await expect(githubGet(path)).rejects.toMatchObject({ code: 'not_configured' });
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  [404, 'not_found'],
  [401, 'unauthorized'],
  [403, 'upstream'],
  [429, 'upstream'],
  [502, 'upstream'],
  [302, 'upstream'],
] as const)('maps HTTP %i without exposing the response body', async (status, code) => {
  vi.mocked(fetch).mockResolvedValue(new Response(token, { status }));
  const result = githubGet(path);
  await expect(result).rejects.toBeInstanceOf(GithubError);
  await expect(result).rejects.toMatchObject({ code });
  await expect(result).rejects.not.toThrow(token);
});

it.each([403, 429])('reports the reset time in Unix seconds for HTTP %i', async status => {
  vi.mocked(fetch).mockResolvedValue(new Response(null, {
    status,
    headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1800000000' },
  }));
  await expect(githubGet(path)).rejects.toMatchObject({
    code: 'rate_limited',
    resetAt: 1800000000,
  });
});

it.each(['network', 'timeout', 'invalid JSON'])('sanitizes %s failures', async failure => {
  const mockFetch = vi.mocked(fetch);
  if (failure === 'invalid JSON') mockFetch.mockResolvedValue(new Response(token));
  else if (failure === 'timeout') mockFetch.mockRejectedValue(new DOMException(token, 'TimeoutError'));
  else mockFetch.mockRejectedValue(new TypeError(token));

  const result = githubGet(path);
  await expect(result).rejects.toMatchObject({ code: 'upstream' });
  await expect(result).rejects.not.toThrow(token);
});

it.each(['https://example.org', '//example.org', '/\\example.org'])('rejects unsafe path %s', async input => {
  await expect(githubGet(input)).rejects.toMatchObject({ code: 'upstream' });
  expect(fetch).not.toHaveBeenCalled();
});

it('encodes owner and repository separately and rejects dot segments', () => {
  expect(githubRepoPath('a/b', 'c?#')).toBe('/repos/a%2Fb/c%3F%23');
  expect(() => githubRepoPath('example', '..')).toThrow(GithubError);
});
