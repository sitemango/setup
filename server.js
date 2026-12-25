/**
 * Campus+ — production server (replaces `next start`).
 *
 * The TanStack Start build produces a Web-Request/Web-Response handler
 * (`dist/server/server.js` default export, `{ fetch }`). This wrapper runs it
 * on Node's http server for local production runs (`npm run start`) and is the
 * same contract the Vercel adapter exposes (`src/server/vercel-entry.js`).
 *
 *   node server.js            # PORT env, default 3000
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import serverEntry from './dist/server/server.js';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';

// The Vite build emits browser assets (JS/CSS/fonts/images + the service
// worker and web manifests) to dist/client. The TanStack Start server entry
// only handles SSR and server routes, so static files are served here first,
// falling through to the app for anything that is not a real file.
const clientDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist', 'client');

const MIME = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

async function tryServeStatic(urlPath, res) {
  // Normalize and prevent path traversal outside the client dir.
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(urlPath, 'http://x').pathname);
  } catch {
    return false;
  }
  if (pathname.includes('\0')) return false;
  const filePath = path.normalize(path.join(clientDir, pathname));
  if (!filePath.startsWith(clientDir + path.sep) && filePath !== clientDir) return false;
  try {
    const st = await stat(filePath);
    if (!st.isFile()) return false;
    const ext = path.extname(filePath).toLowerCase();
    const body = await readFile(filePath);
    res.statusCode = 200;
    res.setHeader('content-type', MIME[ext] ?? 'application/octet-stream');
    res.setHeader('content-length', body.length);
    // Fingerprinted assets (assets/*) are immutable; everything else revalidates.
    if (pathname.includes('/assets/')) res.setHeader('cache-control', 'public, max-age=31536000, immutable');
    else res.setHeader('cache-control', 'public, max-age=3600');
    res.end(body);
    return true;
  } catch {
    return false;
  }
}

async function toWebRequest(req, { host: hostHeader, protocol = 'http' }) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const url = new URL(req.url ?? '/', `${protocol}://${hostHeader ?? host}`);
  const headers = new Headers();
  for (const [key, values] of Object.entries(req.headers)) {
    if (!values) continue;
    if (Array.isArray(values)) for (const value of values) headers.append(key, value);
    else headers.set(key, values);
  }
  const method = (req.method ?? 'GET').toUpperCase();
  return new Request(url, {
    method,
    headers,
    body: body && !['GET', 'HEAD'].includes(method) ? new Uint8Array(body) : undefined,
    duplex: 'half',
  });
}

const httpServer = createServer((req, res) => {
  (async () => {
    // Static browser assets first (GET/HEAD only).
    if ((req.method === 'GET' || req.method === 'HEAD') && (await tryServeStatic(req.url ?? '/', res))) {
      return;
    }
    const request = await toWebRequest(req, {
      hostHeader: req.headers.host,
      protocol: req.headers['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']).split(',')[0].trim() : 'http',
    });
    let response;
    try {
      response = await serverEntry.fetch(request);
    } catch (error) {
      console.error(error);
      response = new Response('Internal Server Error', { status: 500 });
    }
    res.statusCode = response.status;
    res.statusMessage = response.statusText;
    response.headers.forEach((value, key) => {
      // Node manages these itself.
      if (
        key === 'transfer-encoding' ||
        key === 'connection' ||
        key === 'content-length' && !value
      ) {
        return;
      }
      res.setHeader(key, value);
    });
    if (response.body) {
      const reader = response.body.getReader();
      const pump = async () => {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!res.write(value)) {
            await new Promise((resolve) => res.once('drain', resolve));
          }
        }
        res.end();
      };
      await pump();
    } else {
      res.end();
    }
  })().catch((error) => {
    console.error(error);
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  });
});

httpServer.listen(port, host, () => {
  // eslint-disable-next-line no-console -- deliberate one-time operator diagnostic at server start
  console.log(`Campus+ (TanStack Start) listening on http://${host}:${port}`);
});
