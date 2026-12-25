/**
 * Campus+ server-route dispatcher (the ported Next API route handlers + the
 * metadata files).
 *
 * TanStack Start has no per-file server routes, so the ~52 ported Next API
 * route handlers plus `/auth/callback` and the timetable manifest are served
 * from one `requestMiddleware` (wired in `src/start.ts`). This module:
 *
 *   1. short-circuits the metadata files (robots/sitemap/manifest/OG image),
 *   2. matches the request pathname against the route table discovered from
 *      the route.js files under `./handlers` via `import.meta.glob` (a
 *      directory that mirrors the URL, with `[param]` segments as Next dynamic
 *      segments),
 *   3. invokes the matching HTTP method handler with a Next-style request and
 *      a `params` Promise (Next v15 route handlers `await params`),
 *   4. returns the handler's `Response`, which the Start pipeline reconciles
 *      (applying any cookies the handler staged via `setCookie`).
 *
 * A `null` return means "not a server route" — the middleware then calls
 * `next()` and the app router renders the page.
 *
 * `import 'server-only'` keeps the whole handler tree (and the glob it pulls
 * in) out of the client bundle.
 */
import 'server-only';
import { NextResponse } from 'next/server';
import { toNextRequest } from './request.js';
import { renderSeo } from './seo.js';

// Every route.js under handlers/ — the directory tree mirrors the public URL
// (handlers/api/… → /api/…, handlers/auth/… → /auth/…, handlers/timetable/…
// → /timetable/…). Lazy so each handler bundles only when first requested.
const HANDLER_MODULES = import.meta.glob(
  ['./handlers/api/**/route.js', './handlers/auth/**/route.js', './handlers/timetable/manifest/**/route.js'],
  { eager: false },
);

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

function segmentToPattern(segment) {
  return segment.startsWith('[') && segment.endsWith(']')
    ? { param: segment.slice(1, -1) }
    : { literal: segment };
}

/** Build the route table once at module load. */
const ROUTE_TABLE = Object.keys(HANDLER_MODULES).map((key) => {
  const rel = key.replace(/^\.\//, '').replace(/^handlers\//, '').replace(/\/route\.js$/, '');
  const segments = rel.split('/').map(segmentToPattern);
  return { key, segments };
});

/** Match a pathname against the route table; return { route, params } or null. */
function matchPathname(pathname) {
  let path = pathname;
  if (path.startsWith('/')) path = path.slice(1);
  if (path.endsWith('/')) path = path.slice(0, -1);
  const parts = path === '' ? [] : path.split('/');

  for (const route of ROUTE_TABLE) {
    if (route.segments.length !== parts.length) continue;
    const params = {};
    let matched = true;
    for (let i = 0; i < parts.length; i += 1) {
      const seg = route.segments[i];
      if (seg.param) {
        let value;
        try {
          value = decodeURIComponent(parts[i]);
        } catch {
          matched = false;
          break;
        }
        params[seg.param] = value;
      } else if (seg.literal !== parts[i]) {
        matched = false;
        break;
      }
    }
    if (matched) return { route, params };
  }
  return null;
}

/** Normalize a handler result to a `Response` (handles `ImageResponse`). */
async function toResponse(result) {
  if (result && typeof result.toResponse === 'function') return result.toResponse();
  if (result instanceof Response) return result;
  return new NextResponse(null, { status: 204 });
}

/**
 * Try to serve a server route.
 * @returns {Promise<Response | null>} the response, or null to keep routing.
 */
export async function dispatchServerRoute(request, pathname, handlerType) {
  // Never intercept same-origin server functions.
  if (handlerType === 'serverFn') return null;

  // Metadata files first — fixed URLs, no params.
  const seo = await renderSeo(pathname);
  if (seo) return seo;

  const matched = matchPathname(pathname);
  if (!matched) return null;

  const { route, params } = matched;
  const mod = await HANDLER_MODULES[route.key]();
  const method = request.method === 'HEAD' ? 'GET' : request.method.toUpperCase();
  const handler = mod[method];
  if (typeof handler !== 'function') {
    const allowed = HTTP_METHODS.filter((m) => typeof mod[m] === 'function');
    return NextResponse.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: allowed.join(', ') } });
  }

  const nextRequest = toNextRequest(request);
  // Next v15 passes `params` as a Promise; handlers destructure after `await`.
  const result = await handler(nextRequest, { params: Promise.resolve(params) });
  return toResponse(result);
}
