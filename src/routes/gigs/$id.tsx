import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the gig detail subtree (owns the `$id` param). Renders its
 * child — the detail (`$id/index.tsx`) or the edit form (`$id/edit`). Mirrors
 * the `campus/events/$id` and `explore/projects/$id` layouts.
 */
export const Route = createFileRoute('/gigs/$id')({
  component: () => <Outlet />,
});
