// Keeps the agent's Read, Grep and Glob tools inside one directory. Used by grade.mjs and ask.mjs,
// which both handle untrusted student text while the OAuth token is in the environment.

import { realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

function isInside(root, target) {
  if (!target) return true;
  if (target.startsWith('~')) return false;
  let full = resolve(root, target);
  try {
    // Follows symlinks, so a link committed in a PR cannot point outside.
    full = realpathSync(full);
  } catch {
    // A path that does not exist cannot leak anything; check it as written.
  }
  const rel = relative(realpathSync(root), full);
  return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}

export function isAllowed(root, toolName, input) {
  const pattern = toolName === 'Glob' ? input.pattern : input.glob;
  // Also catches absolute or home paths hidden in braces, such as "{/etc,src}/*".
  const escapes = Boolean(pattern) && (isAbsolute(pattern) || pattern.includes('..') || /(^|[{,])\s*[/~]/.test(pattern));
  return !escapes && isInside(root, input.file_path) && isInside(root, input.path);
}

// Value for the `hooks` option of query().
export function readGuard(root) {
  const guard = async ({ tool_name: name, tool_input: input }) =>
    isAllowed(root, name, input)
      ? {}
      : {
          hookSpecificOutput: {
            hookEventName: 'PreToolUse',
            permissionDecision: 'deny',
            permissionDecisionReason: 'Only files inside the working directory can be read.',
          },
        };
  return { PreToolUse: [{ hooks: [guard] }] };
}
