import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * Gigs board layout. Port of `app/(shell)/(app)/gigs/layout.js` — the original
 * only imports scoped stylesheets (already loaded globally) and passes
 * children through, so this is a bare pass-through for the list (`index`), the
 * detail subtree (`$id`) and the post form (`new`).
 */
export const Route = createFileRoute('/gigs')({
  component: () => <Outlet />,
});
