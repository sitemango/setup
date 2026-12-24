import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the ride detail subtree (owns the `$id` param).
 * Renders its child — the detail or the owner edit form. See
 * `app/(shell)/(app)/campus/rides/[id]/page.js` + `[id]/edit/page.js`.
 */
export const Route = createFileRoute('/campus/rides/$id')({
  component: () => <Outlet />,
});
