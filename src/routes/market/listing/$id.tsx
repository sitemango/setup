import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the listing subtree (owns the `$id` param). Renders its
 * child — the listing page (`$id/index.tsx`) or the seller's edit surface
 * (`$id/edit`). Mirrors the `communities/$slug` layout.
 */
export const Route = createFileRoute('/market/listing/$id')({
  component: () => <Outlet />,
});
