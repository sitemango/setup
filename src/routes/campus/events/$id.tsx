import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the event detail subtree (owns the `$id` param).
 * Renders its child — the detail (`$id/index.tsx`) or an organizer sub-page
 * (`$id/edit`, `$id/dashboard`, `$id/registrations`, `$id/payments`,
 * `$id/referrals`, `$id/check-in`, `$id/passes/$ticket`). Mirrors the
 * `app/(shell)/(app)/campus/events/[id]/` folder.
 */
export const Route = createFileRoute('/campus/events/$id')({
  component: () => <Outlet />,
});
