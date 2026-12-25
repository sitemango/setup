/**
 * next/server → standard Web API for API route handlers.
 *
 * The ported Next.js route handlers use `NextResponse.json(...)`,
 * `NextResponse.redirect(...)`, `request.headers`, `request.url`,
 * `request.json()`, `request.body` and the Next cookie jars
 * `request.cookies` / `response.cookies`. `NextRequest`/`NextResponse` are
 * thin subclasses of the Web APIs and the cookie jars map onto the standard
 * `Cookie` / `Set-Cookie` headers, so route bodies port with their bodies
 * unchanged.
 *
 * The cookie serializers use `cookie-es` (the same library TanStack Start uses
 * internally) so the emitted `Set-Cookie` header is byte-compatible with what
 * `@supabase/ssr` and the browser expect.
 */
// Server-only: `NextRequest`/`NextResponse` are used by API route handlers,
// which run on the server. The marker keeps this out of the client bundle
// (the `server-only` import is aliased to a no-op for builds).
import 'server-only';
import { parse, parseSetCookie, serialize } from 'cookie-es';

/** Serialize cookie options the way Next's `response.cookies.set` expects. */
function normalizeAttributes(options: Record<string, unknown> = {}) {
  const attrs: Record<string, unknown> = { ...(options as Record<string, unknown>) };
  if (attrs.path === undefined) attrs.path = '/';
  if (attrs.sameSite !== undefined) {
    const v = attrs.sameSite;
    attrs.sameSite =
      v === true ? 'Lax' : v === false ? undefined : (v as string).charAt(0).toUpperCase() + (v as string).slice(1);
    if (attrs.sameSite === undefined) delete attrs.sameSite;
  }
  return attrs;
}

/** Read the multiple `Set-Cookie` header values off a response. */
function getSetCookies(headers: Headers): string[] {
  if (typeof (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie === 'function') {
    return (headers as Headers & { getSetCookie: () => string[] }).getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

/** Next's read/write `response.cookies` view (backed by `Set-Cookie`). */
export class ResponseCookies {
  private res: Response;
  constructor(res: Response) {
    this.res = res;
  }

  set(name: string, value: string, options: Record<string, unknown> = {}) {
    const headers = this.res.headers;
    const serialized = serialize(name, value, normalizeAttributes(options));
    // Replace any existing cookie with the same name, otherwise append.
    const rest = getSetCookies(headers).filter((c) => parseSetCookie(c).name !== name);
    rest.push(serialized);
    headers.delete('set-cookie');
    for (const c of rest) headers.append('set-cookie', c);
    return this;
  }

  get(name: string) {
    for (const c of getSetCookies(this.res.headers)) {
      const parsed = parseSetCookie(c);
      if (parsed.name === name) return parsed;
    }
    return undefined;
  }

  getAll() {
    return getSetCookies(this.res.headers).map(parseSetCookie);
  }

  has(name: string) {
    return this.get(name) !== undefined;
  }

  delete(name: string, options: Record<string, unknown> = {}) {
    return this.set(name, '', { ...options, maxAge: 0, expires: new Date(0) });
  }
}

/** Next's `request.cookies` view (backed by the `Cookie` request header). */
export class RequestCookies {
  private req: Request;
  constructor(req: Request) {
    this.req = req;
  }

  private all() {
    return parse(this.req.headers.get('cookie') || '');
  }

  get(name: string) {
    const value = this.all()[name];
    return value === undefined ? undefined : { name, value };
  }

  getAll() {
    return Object.entries(this.all()).map(([name, value]) => ({ name, value }));
  }

  has(name: string) {
    return name in this.all();
  }

  // The request cookie jar is read-only on the wire; Next's methods are no-ops
  // here (writing a request cookie has no transport meaning).
  set() {
    return this;
  }
  delete() {
    return this;
  }
  clear() {
    return this;
  }
}

export class NextRequest extends Request {
  /** Cookie view matching Next's `request.cookies`. */
  get cookies() {
    return new RequestCookies(this);
  }
}

export class NextResponse extends Response {
  static json(body: unknown, init: ResponseInit = {}) {
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');
    return new NextResponse(JSON.stringify(body ?? null), {
      ...init,
      headers,
    });
  }

  static redirect(url: string | URL, init: ResponseInit = {}) {
    const status = (init.status ?? 307) as number;
    const headers = new Headers(init.headers);
    headers.set('location', String(url));
    return new NextResponse(null, { ...init, status, headers });
  }

  /** Cookie view matching Next's `response.cookies`. */
  get cookies() {
    return new ResponseCookies(this);
  }
}
