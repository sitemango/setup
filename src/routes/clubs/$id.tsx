import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the club detail subtree (owns the `$id` param). Renders its
 * child — the legacy UUID 308 redirect (`$id/index.tsx`) or a management
 * surface (`$id/edit`, `$id/manage`). Mirrors the `gigs/$id` and
 * `campus/events/$id` layouts.
 */
export const Route = createFileRoute('/clubs/$id')({
  component: () => <Outlet />,
});
