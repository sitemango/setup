import { AppLayout } from '@/components/layout/AuthenticatedAppFrame';
import { AppShell } from '@/components/layout/AppShell';

/**
 * Shared chrome for public routes without changing their anonymous access.
 *
 * Migration note: this used to be an async Server Component that resolved the
 * optional session itself. TanStack Start runs every component on the client
 * too, so the session resolution moved to the `(shell)` route loader, which
 * passes the resolved `frame`. A complete, non-blocked session renders the
 * authenticated frame; anything else (anonymous, onboarding-in-progress,
 * suspended) renders the bare application shell.
 */
export function OptionalAppFrame({ frame, children }) {
  if (frame?.authed) {
    return <AppLayout frame={frame}>{children}</AppLayout>;
  }
  return <AppShell>{children}</AppShell>;
}
