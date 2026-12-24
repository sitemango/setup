import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the lost & found report detail subtree (owns the `$id` param).
 * Renders its child — the detail or the owner edit form. See
 * `app/(shell)/(app)/campus/lost-found/[id]/page.js` + `[id]/edit/page.js`.
 */
export const Route = createFileRoute('/campus/lost-found/$id')({
  component: () => <Outlet />,
});
