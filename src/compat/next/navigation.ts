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
import { useEffect, useState } from 'react';
import {
  redirect as routerRedirect,
  notFound as routerNotFound,
  useRouter as useTanStackRouter,
} from '@tanstack/react-router';

type LocationState = { location: { pathname: string; search: string } };

/**
 * Null-safe read of the router state.
 *
 * TanStack's `useRouterState` dereferences the context router
 * (`router.isServer`) and throws when the component is rendered outside a
 * `RouterProvider` — which is exactly how the unit tests SSR components
 * (Next.js's own `usePathname`/`useSearchParams` tolerate that context).
 * This tracks the same internal store `useRouterState` subscribes to, so
 * the app behaviour is unchanged (live across navigations); with no router
 * it yields `null` and the callers fall back to Next-style defaults
 * instead of crashing.
 */
function useRouterStateSafe(): LocationState | null {
  const router = useTanStackRouter({ warn: false });
  const [state, setState] = useState<LocationState | null>(
    router ? (router.state as LocationState) : null,
  );
  useEffect(() => {
    if (!router) return;
    // The useState initializer already holds the current state; the effect
    // only subscribes to later changes (setState in the callback, never
    // synchronously in the effect body).
    const store = (router as { stores: { __store: { subscribe: (l: (s: LocationState) => void) => () => void } } }).stores.__store;
    return store.subscribe((next) => setState(next));
  }, [router]);
  return state;
}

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
  const router = useTanStackRouter({ warn: false });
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
  const state = useRouterStateSafe();
  // Next renders '/' before the document URL is known in a bare SSR pass.
  return state ? state.location.pathname : '/';
}

export function useSearchParams() {
  const state = useRouterStateSafe();
  return new URLSearchParams(state ? state.location.search : '');
}

/** Initial-document script injection is handled in __root; keep a no-op so
 *  EarlyDocumentScripts-style components keep compiling. */
export function useServerInsertedHTML(_callback) {}
