/**
 * next/link → TanStack Router Link.
 *
 * Keeps the exact `<Link href=...>` call sites across the component tree
 * working while routing is handled by TanStack Router. `href` may include a
 * query string and/or hash; those are split into the router's `search`/`hash`
 * so the address bar, active states and deep links all match Next's behaviour.
 *
 * Stripped (Next-specific, unused by this app or superseded): `as`, `asPath`,
 * `shallow`, `legacyBehavior`, `prefetch` (TanStack preloads on intent via the
 * router's `defaultPreload`).
 */
import { Link as RouterLink } from '@tanstack/react-router';

const EXTERNAL_RE = /^[a-z][a-z0-9+.-]*:/i; // http:, https:, mailto:, tel: ...

function parseHref(href) {
  if (typeof href !== 'string' || href === '') {
    return { to: href ?? '/', search: undefined, hash: undefined, external: false };
  }
  // Absolute/protocol URLs render as a plain anchor.
  if (EXTERNAL_RE.test(href) || href.startsWith('//')) {
    return { external: true, href };
  }
  const [pathPart, queryAndHash = ''] = href.split('?');
  const query = queryAndHash.split('?')[0] ?? '';
  const hash = queryAndHash.includes('#') ? queryAndHash.slice(queryAndHash.indexOf('#')) : '';
  const search = query
    ? Object.fromEntries(new URLSearchParams(query).entries())
    : undefined;
  return { to: pathPart || '/', search, hash: hash || undefined, external: false };
}

export default function Link({
  href,
  prefetch,
  as,
  asPath,
  shallow,
  legacyBehavior,
  children,
  ...rest
}) {
  const parsed = parseHref(href);
  if (parsed.external) {
    return (
      <a href={parsed.href} {...rest}>
        {children}
      </a>
    );
  }
  // `prefetch={false}` is the only meaningful value; otherwise rely on the
  // router's intent-based preloading.
  const preload = prefetch === false ? false : undefined;
  return (
    <RouterLink to={parsed.to} search={parsed.search} hash={parsed.hash} preload={preload} {...rest}>
      {children}
    </RouterLink>
  );
}
