const messages = {
  not_found: 'GitHub resource not found.',
  unauthorized: 'GitHub authentication failed.',
  rate_limited: 'GitHub rate limit reached.',
  not_configured: 'GitHub access is not configured.',
  upstream: 'GitHub request failed.',
};

export class GithubError extends Error {
  constructor(
    readonly code: keyof typeof messages,
    /** Rate limit reset time in Unix seconds, when supplied by GitHub. */
    readonly resetAt?: number,
  ) {
    super(messages[code]);
    this.name = 'GithubError';
  }
}

export function githubRepoPath(owner: string, repo: string): string {
  // encodeURIComponent leaves dot segments intact, so reject them before URL parsing.
  if ([owner, repo].some(part => !part || part === '.' || part === '..')) {
    throw new GithubError('upstream');
  }
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}

export async function githubGet<T>(path: string): Promise<T> {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) throw new GithubError('not_configured');
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    throw new GithubError('upstream');
  }

  try {
    const response = await fetch(`https://api.github.com${path}`, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'student-portal',
      },
    });

    if (response.ok) return await response.json() as T;
    const { status, headers } = response;
    if (status === 404) throw new GithubError('not_found');
    if (status === 401) throw new GithubError('unauthorized');
    if ((status === 403 || status === 429) && headers.get('x-ratelimit-remaining') === '0') {
      const reset = Number(headers.get('x-ratelimit-reset'));
      const resetAt = Number.isSafeInteger(reset) && reset > 0 ? reset : undefined;
      throw new GithubError('rate_limited', resetAt);
    }
    throw new GithubError('upstream');
  } catch (error) {
    if (error instanceof GithubError) throw error;
    // Transport and JSON errors may contain sensitive request or response data.
    throw new GithubError('upstream');
  }
}
