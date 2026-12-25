/**
 * Wrap the raw incoming `Request` so a ported Next route handler can read
 * `request.cookies` (the Next `RequestCookies` view) alongside the standard
 * `request.url` / `.headers` / `.method` / `.json()` / `.body`.
 *
 * A `Proxy` is used rather than a `new Request(...)` copy on purpose: a copy
 * cannot carry the original request body (a `ReadableStream` cannot be read
 * into a second request), and many storage handlers read `request.body` /
 * `request.json()` to accept uploads. The proxy forwards every property to the
 * original request — including the live body — and only synthesizes `.cookies`.
 * `proxy instanceof Request` still holds because the prototype chain follows
 * the target.
 */
import 'server-only';
import { RequestCookies } from 'next/server';

export function toNextRequest(request) {
  return new Proxy(request, {
    get(target, prop) {
      if (prop === 'cookies') return new RequestCookies(target);
      const value = target[prop];
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}
