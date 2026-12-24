import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the team request detail subtree (owns the `$id` param).
 * Renders its child — the detail or the owner edit form. See
 * `app/(shell)/(app)/campus/teams/[id]/page.js` + `[id]/edit/page.js`.
 */
export const Route = createFileRoute('/campus/teams/$id')({
  component: () => <Outlet />,
});
