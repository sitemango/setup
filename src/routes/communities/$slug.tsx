import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the community detail subtree (owns the `$slug` param).
 * Renders its child — the community page (`$slug/index.tsx`) or the
 * management surface (`$slug/manage`). Mirrors the `clubs/$id` layout.
 */
export const Route = createFileRoute('/communities/$slug')({
  component: () => <Outlet />,
});
