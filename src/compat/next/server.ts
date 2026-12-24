/**
 * next/server → standard Web API for API route handlers.
 *
 * This app's 47 API routes use only `NextResponse.json(...)`,
 * `NextResponse.redirect(...)`, `request.headers`, `request.url`,
 * `request.json()` and `request.cookies` — all plain `Request`/`Response`
 * surface. So `NextRequest`/`NextResponse` are thin subclasses of the Web
 * APIs and route bodies port with their bodies unchanged.
 */

// Server-only: `NextRequest`/`NextResponse` are used by API route handlers,
// which run on the server. The marker keeps this out of the client bundle
// (the `server-only` import is aliased to a no-op for builds).
import 'server-only';

export class NextRequest extends Request {
  /** Cookie view matching Next's `request.cookies` (plain name→value map). */
  get cookies() {
    const out = {};
    const header = this.headers.get('cookie');
    if (header) {
      for (const part of header.split(';')) {
        const idx = part.indexOf('=');
        if (idx === -1) continue;
        const name = part.slice(0, idx).trim();
        const value = part.slice(idx + 1).trim();
        if (name) out[name] = decodeURIComponent(value);
      }
    }
    return out;
  }
}

export class NextResponse extends Response {
  static json(body, init = {}) {
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');
    return new NextResponse(JSON.stringify(body ?? null), {
      ...init,
      headers,
    });
  }

  static redirect(url, init = {}) {
    const status = init.status ?? 307;
    const headers = new Headers(init.headers);
    headers.set('location', String(url));
    return new NextResponse(null, { ...init, status, headers });
  }
}
