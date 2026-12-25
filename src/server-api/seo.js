/**
 * Render Next.js "metadata" files (robots.txt, sitemap.xml, the PWA
 * manifest and the /wrapped OpenGraph image) as plain `Response`s.
 *
 * In Next's App Router these live at `app/robots.js`, `app/sitemap.js`,
 * `app/manifest.js` and `app/wrapped/opengraph-image.js` and Next serializes
 * their default-export values to a fixed URL + content type. Here we do the
 * same serialization by hand, because TanStack Start has no per-file server
 * routes — these are served from the single request-middleware dispatcher
 * (see dispatch.js).
 */
import 'server-only';
import robotsFactory from './seo/robots.js';
import sitemapFactory from './seo/sitemap.js';
import manifestFactory from './seo/manifest.js';
import ogImageFactory from './seo/opengraph-image.js';

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toIsoDate(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'number') return new Date(value).toISOString();
  return String(value);
}

function renderRobots() {
  const doc = robotsFactory();
  const lines = [];
  for (const rule of doc.rules || []) {
    lines.push(`User-agent: ${rule.userAgent}`);
    for (const path of rule.disallow || []) lines.push(`Disallow: ${path}`);
    for (const path of rule.allow || []) lines.push(`Allow: ${path}`);
  }
  if (doc.host) lines.push(`Host: ${doc.host}`);
  if (doc.sitemap) lines.push(`Sitemap: ${doc.sitemap}`);
  lines.push('');
  return new Response(lines.join('\n'), {
    status: 200,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}

async function renderSitemap() {
  const entries = (await sitemapFactory()) || [];
  const rows = entries.map((entry) => {
    let xml = `  <url>\n    <loc>${escapeXml(entry.url)}</loc>\n`;
    const modified = toIsoDate(entry.lastModified);
    if (modified) xml += `    <lastModified>${escapeXml(modified)}</lastModified>\n`;
    if (entry.changeFrequency) xml += `    <changeFrequency>${escapeXml(entry.changeFrequency)}</changeFrequency>\n`;
    if (entry.priority !== undefined && entry.priority !== null) xml += `    <priority>${escapeXml(entry.priority)}</priority>\n`;
    return `${xml}  </url>`;
  });
  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    rows.join('\n') +
    '\n</urlset>\n';
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
}

function renderManifest() {
  const manifest = manifestFactory();
  return new Response(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: { 'content-type': 'application/manifest+json; charset=utf-8' },
  });
}

async function renderOgImage() {
  const image = ogImageFactory();
  // The `next/og` compat `ImageResponse` exposes `.toResponse()` (Next's
  // runtime resolves it implicitly; we resolve it explicitly).
  return image && typeof image.toResponse === 'function' ? image.toResponse() : image;
}

/** Return a `Response` for a known metadata URL, or null to keep routing. */
export async function renderSeo(pathname) {
  switch (pathname) {
    case '/robots.txt':
      return renderRobots();
    case '/sitemap.xml':
      return renderSitemap();
    case '/manifest.webmanifest':
    case '/manifest.json':
      return renderManifest();
    case '/wrapped/opengraph-image':
      return renderOgImage();
    default:
      return null;
  }
}
