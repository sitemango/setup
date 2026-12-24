import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the project detail subtree (owns the `$id` param). Renders
 * its child — the detail (`$id/index.tsx`) or the edit form (`$id/edit`).
 * Mirrors the `campus/events/$id` layout.
 */
export const Route = createFileRoute('/explore/projects/$id')({
  component: () => <Outlet />,
});
