import * as React from 'react';
import { useEffect } from 'react';
import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import RetroErrorPage from '@/components/feedback/RetroErrorPage';

/**
 * Global error boundary (replaces `app/error.js`).
 *
 * TanStack's router error boundary invokes the error component with
 * `{ error, reset }`, mirroring Next's `<error>` contract. `RetroErrorPage`
 * renders in its `runtime` mode ("Something went wrong." + a Retry button
 * wired to `reset`). Like the original `'use client'` component, the console
 * log is effect-scoped so it runs on the client after hydration rather than
 * during SSR.
 */
function GlobalErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  useEffect(() => {
    const e = error as { digest?: string; message?: string };
    console.error('[campus+] render error', e?.digest || e?.message);
  }, [error]);
  return React.createElement(RetroErrorPage, { runtime: true, reset });
}

export function getRouter() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: 'intent',
    // Every route that does not define its own `errorComponent` (i.e. all of
    // them) falls back to this boundary, matching Next's root `app/error.js`.
    defaultErrorComponent: GlobalErrorComponent,
  });
  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
