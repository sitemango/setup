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
import { Link as RouterLink, useRouter } from '@tanstack/react-router';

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
  // Hook first, unconditionally: when no router is mounted (unit-test SSR,
  // islands rendered outside a <RouterProvider>) degrade to a real
  // `<a href>` — exactly what next/link does without a Next router.
  const router = useRouter({ warn: false });
  const parsed = parseHref(href);
  if (parsed.external || !router) {
    const target = parsed.external ? parsed.href : (href ?? '/');
    // Attribute order matches next/link (user props first, href last).
    return (
      <a {...rest} href={target}>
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
