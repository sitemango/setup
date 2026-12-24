/**
 * Convert a Next.js metadata object (the shape produced by `lib/seo.js`
 * `publicMetadata` / `noindexMetadata`) into a TanStack Router `head` object.
 *
 * This module is intentionally client-safe (it only depends on
 * `lib/canonical` and `lib/constants`): route `head` functions run on the
 * server for the initial SSR document and again in the browser when the router
 * updates the document head during client navigation, so nothing here may
 * import a `server-only` module. The metadata object itself is produced
 * server-side in the route loader and travels as plain, serialisable data.
 */
import { absoluteUrl, SITE_URL } from '@/lib/canonical';
import { PLATFORM } from '@/lib/constants';

function robotsContent(robots) {
  if (!robots) return undefined;
  const index = robots.index !== false;
  const follow = robots.follow !== false;
  if (!index) return 'noindex, nofollow';
  return follow ? 'index, follow' : 'index, nofollow';
}

function ogImageEntries(images) {
  const out = [];
  if (!Array.isArray(images)) return out;
  images.forEach((image, i) => {
    if (!image?.url) return;
    const key = i === 0 ? '' : `:${i + 1}`;
    out.push({ property: `og:image${key}`, content: image.url });
    if (image.width) out.push({ property: `og:image:width${key ? `:${i + 1}` : ''}`, content: String(image.width) });
    if (image.height) out.push({ property: `og:image:height${key ? `:${i + 1}` : ''}`, content: String(image.height) });
    if (image.alt) out.push({ property: `og:image:alt${key ? `:${i + 1}` : ''}`, content: image.alt });
  });
  return out;
}

export function toTanStackHead(meta = {}) {
  const { title, description, alternates, robots, openGraph: og, twitter } = meta;
  const canonical = alternates?.canonical;
  const metaTags = [];

  if (title) metaTags.push({ title });
  if (description) metaTags.push({ description });
  const robotsContent_ = robotsContent(robots);
  if (robotsContent_) metaTags.push({ name: 'robots', content: robotsContent_ });

  if (og) {
    if (og.title) metaTags.push({ property: 'og:title', content: og.title });
    if (og.description) metaTags.push({ property: 'og:description', content: og.description });
    if (og.url) metaTags.push({ property: 'og:url', content: og.url });
    if (og.siteName) metaTags.push({ property: 'og:site_name', content: og.siteName });
    if (og.type) metaTags.push({ property: 'og:type', content: og.type });
    if (og.locale) metaTags.push({ property: 'og:locale', content: og.locale });
    metaTags.push(...ogImageEntries(og.images));
  }

  if (twitter) {
    if (twitter.card) metaTags.push({ name: 'twitter:card', content: twitter.card });
    if (twitter.title) metaTags.push({ name: 'twitter:title', content: twitter.title });
    if (twitter.description) metaTags.push({ name: 'twitter:description', content: twitter.description });
    const images = Array.isArray(twitter.images) ? twitter.images : [];
    images.forEach((image, i) => {
      if (!image?.url) return;
      const key = i === 0 ? '' : `:${i + 1}`;
      metaTags.push({ name: `twitter:image${key}`, content: image.url });
      if (image.alt) metaTags.push({ name: `twitter:image:alt${key}`, content: image.alt });
    });
  }

  const links = [];
  if (canonical) {
    const href = canonical.startsWith('http') ? canonical : absoluteUrl(canonical);
    links.push({ rel: 'canonical', href });
  }

  return { meta: metaTags, links };
}

/** Convenience for the landing page, which also sets the title template. */
export function landingHead(meta = {}) {
  const head = toTanStackHead(meta);
  head.meta.unshift({ title: `${PLATFORM.name} — ${PLATFORM.collegeName}` });
  return head;
}

/**
 * Head for public (and most) pages built with `lib/seo.js#publicMetadata`.
 *
 * The Next.js root layout used `title.template: '%s · Campus+'`, which Next
 * applied to every page title but NOT to the landing's fully-qualified custom
 * title. This reproduces that: the `<title>` tag gains the " · Campus+"
 * suffix, while `og:title` / `twitter:title` (which `publicMetadata` builds
 * with a " | " separator) are left untouched.
 */
export function publicHead(meta = {}) {
  const head = toTanStackHead(meta);
  head.meta = head.meta.map((tag) => (tag.title ? { ...tag, title: `${tag.title} · ${PLATFORM.name}` } : tag));
  return head;
}
