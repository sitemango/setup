import { createFileRoute, redirect } from '@tanstack/react-router';

/**
 * Legacy step 2 of the one-time-code flow. Port of `app/login/verify/page.js`.
 *
 * The six-digit code was replaced by Google OAuth, so there is nothing to
 * verify here any more. The route is kept (it is still part of the documented
 * surface and old email/bookmark links point here) and forwards to /login,
 * which explains the new flow. No session logic lives here.
 */
export const Route = createFileRoute('/login/verify')({
  beforeLoad: () => {
    throw redirect({ to: '/login', search: { notice: 'google' }, statusCode: 307 });
  },
  component: () => null,
});
