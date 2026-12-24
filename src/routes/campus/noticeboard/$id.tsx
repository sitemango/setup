import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the notice detail subtree (owns the `$id` param).
 * Renders its child — the detail or the staff edit form. See
 * `app/(shell)/(app)/campus/noticeboard/[id]/page.js` + `[id]/edit/page.js`.
 */
export const Route = createFileRoute('/campus/noticeboard/$id')({
  component: () => <Outlet />,
});
