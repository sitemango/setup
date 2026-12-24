/**
 * next/headers → TanStack Start request utilities.
 *
 * `headers()` resolves to a standard `Headers` view of the incoming request;
 * `cookies()` resolves to a small store matching the surface this app uses:
 *   - getAll()            → [{ name, value }]
 *   - get(name)           → { name, value } | undefined
 *   - set(name, value, o) → stage a Set-Cookie on the current response
 *   - delete(name, o)     → stage an expiring cookie
 *
 * Available in loaders, server functions and server route handlers — the same
 * request-scoped contexts Next's RSC/route handlers provided.
 */
// Server-only: `cookies`/`headers` are request-scoped and only exist on the
// server (loaders, server functions, API routes). The marker keeps this module
// out of the client bundle; the `server-only` import is aliased to a no-op for
// builds (see src/compat/server-only.js) so it does not throw under TanStack.
import 'server-only';
import {
  getCookies,
  setCookie,
  deleteCookie,
  getRequestHeaders,
} from '@tanstack/react-start/server';

export async function headers() {
  const requestHeaders = getRequestHeaders();
  const headers = new Headers();
  requestHeaders.forEach((value, key) => headers.set(key, value));
  return headers;
}

function toStore() {
  const all = getCookies();
  return {
    getAll() {
      return Object.entries(all).map(([name, value]) => ({ name, value }));
    },
    get(name) {
      const value = all[name];
      return value === undefined ? undefined : { name, value };
    },
    set(name, value, options) {
      try {
        setCookie(name, value, options);
      } catch {
        // Read-only render context (SSR page): the session cookie refresh is
        // owned by the request middleware, which runs with full response access.
      }
    },
    delete(name, options) {
      try {
        deleteCookie(name, options);
      } catch {
        /* same as above */
      }
    },
    has(name) {
      return name in all;
    },
  };
}

export async function cookies() {
  return toStore();
}
