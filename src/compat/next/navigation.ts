/**
 * next/navigation → TanStack Router equivalents.
 *
 * The app uses a small surface: useRouter().push/replace/refresh,
 * usePathname(), useSearchParams(), redirect(), permanentRedirect() and
 * notFound(). Each maps to the router primitive with the same semantics:
 *
 *   - redirect(href)         → throw redirect({ href })        (307)
 *   - permanentRedirect(href) → throw redirect({ href, 308 })
 *   - notFound()             → throw notFound()  (router renders the
 *                                             notFound route / 404 status)
 *   - router.refresh()       → router.invalidate() (re-run loaders)
 *   - useServerInsertedHTML  → no-op: the initial-document scripts
 *                              (theme prehydration etc.) live in
 *                              src/routes/__root.tsx <head> instead.
 */
import {
  redirect as routerRedirect,
  notFound as routerNotFound,
  useRouter as useTanStackRouter,
  useRouterState,
} from '@tanstack/react-router';

export function redirect(href, options) {
  throw routerRedirect({
    href,
    statusCode: options?.permanent === true ? 308 : 307,
  });
}

export function permanentRedirect(href) {
  throw routerRedirect({ href, statusCode: 308 });
}

export function notFound() {
  throw routerNotFound();
}

export function useRouter() {
  const router = useTanStackRouter();
  return {
    push(href) {
      return router.navigate({ href });
    },
    replace(href) {
      return router.navigate({ href, replace: true });
    },
    refresh() {
      return router.invalidate();
    },
    prefetch(href) {
      // Best effort: the router already preloads on intent; nothing to do
      // here for a string href beyond letting navigation resolve it.
      return Promise.resolve();
    },
    back() {
      window.history.back();
    },
    forward() {
      window.history.forward();
    },
  };
}

export function usePathname() {
  return useRouterState({ select: (state) => state.location.pathname });
}

export function useSearchParams() {
  return useRouterState({
    select: (state) => new URLSearchParams(state.location.search),
  });
}

/** Initial-document script injection is handled in __root; keep a no-op so
 *  EarlyDocumentScripts-style components keep compiling. */
export function useServerInsertedHTML(_callback) {}
