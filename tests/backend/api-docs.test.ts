import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { createDb } from '../../backend/src/db';
import { createApp } from '../../backend/src/app';

interface RouterLayer {
  rawPath?: string | string[];
  slash?: boolean;
  route?: {
    path: string | string[];
    methods: Record<string, boolean>;
  };
  handle?: {
    stack?: RouterLayer[];
  };
}

const API_DOCS_PATH = path.resolve(__dirname, '../../docs/api.md');
const DOC_ROUTE_HEADING = /^###\s+(GET|POST|PUT|PATCH|DELETE)\s+(\/\S+)\s*$/gm;

function joinPaths(prefix: string, segment: string): string {
  if (!segment || segment === '/') return prefix || '/';

  const normalizedPrefix = prefix === '/' ? '' : prefix.replace(/\/+$/, '');
  const normalizedSegment = segment.startsWith('/') ? segment : `/${segment}`;

  return `${normalizedPrefix}${normalizedSegment}`;
}

function toPathList(rawPath: string | string[] | undefined): string[] {
  if (!rawPath) return [''];

  return Array.isArray(rawPath) ? rawPath : [rawPath];
}

// Express 5 (router 2.x) keeps the uncompiled mount path on layer.rawPath.
function collectRoutes(stack: RouterLayer[], prefix = ''): string[] {
  const routes: string[] = [];

  for (const layer of stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods)
        .filter((method) => layer.route!.methods[method])
        .map((method) => method.toUpperCase());

      for (const routePath of toPathList(layer.route.path)) {
        const fullPath = joinPaths(prefix, routePath);

        for (const method of methods) {
          routes.push(`${method} ${fullPath}`);
        }
      }

      continue;
    }

    if (Array.isArray(layer.handle?.stack)) {
      const mountPaths = layer.slash ? [''] : toPathList(layer.rawPath);

      for (const mountPath of mountPaths) {
        routes.push(...collectRoutes(layer.handle.stack, joinPaths(prefix, mountPath)));
      }
    }
  }

  return [...new Set(routes)].sort();
}

function parseDocumentedRoutes(markdown: string): string[] {
  const routes: string[] = [];

  for (const match of markdown.matchAll(DOC_ROUTE_HEADING)) {
    routes.push(`${match[1]} ${match[2]}`);
  }

  return [...new Set(routes)].sort();
}

function findMissingRoutes(registered: string[], documented: string[]): string[] {
  const docSet = new Set(documented);

  return registered.filter((route) => !docSet.has(route));
}

describe('API reference documentation', () => {
  let db: DataSource;

  beforeEach(async () => {
    db = await createDb(':memory:');
  });

  afterEach(async () => {
    if (db.isInitialized) await db.destroy();
  });

  it('documents every registered /api route in docs/api.md', () => {
    const app = createApp(db);
    const stack = (app as unknown as { router: { stack: RouterLayer[] } }).router.stack;
    const registered = collectRoutes(stack).filter((route) => route.split(' ')[1].startsWith('/api/'));
    const documented = parseDocumentedRoutes(readFileSync(API_DOCS_PATH, 'utf8'));

    expect(registered.length).toBeGreaterThan(0);
    expect(findMissingRoutes(registered, documented)).toEqual([]);
  });

  it('does not list stale routes in docs/api.md that are not registered', () => {
    const app = createApp(db);
    const stack = (app as unknown as { router: { stack: RouterLayer[] } }).router.stack;
    const registered = collectRoutes(stack).filter((route) => route.split(' ')[1].startsWith('/api/'));
    const documented = parseDocumentedRoutes(readFileSync(API_DOCS_PATH, 'utf8'));

    expect(findMissingRoutes(documented, registered)).toEqual([]);
  });

  it('reports routes missing from docs/api.md', () => {
    const registered = ['GET /api/health', 'POST /api/undocumented'];
    const documented = parseDocumentedRoutes('### GET /api/health\n');

    expect(findMissingRoutes(registered, documented)).toEqual(['POST /api/undocumented']);
  });
});
