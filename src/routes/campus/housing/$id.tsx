import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the housing post detail subtree (owns the `$id` param).
 * Renders its child — the detail (`$id/index.tsx`) or the owner edit form
 * (`$id/edit.tsx`) — so the two do not nest. See
 * `app/(shell)/(app)/campus/housing/[id]/page.js` + `[id]/edit/page.js`.
 */
export const Route = createFileRoute('/campus/housing/$id')({
  component: () => <Outlet />,
});
