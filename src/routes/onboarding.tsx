import { createFileRoute, redirect } from '@tanstack/react-router';
import { getCurrentUser } from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/config';
import { ROUTES } from '@/lib/constants';
import { OnboardingForm } from '@/components/auth/OnboardingForm';
import { publicHead } from '@/src/compat/head';

/**
 * First-run profile setup (spec §7). Port of `app/onboarding/page.js`.
 * Standalone page: no app shell.
 *
 * Uses `getCurrentUser` (NOT `requireUser`) — `requireUser` itself bounces
 * unfinished profiles back to `/onboarding`, which would loop. Redirects run
 * in `beforeLoad`; the component reads the resolved `storageId`/`accountType`.
 */
export const Route = createFileRoute('/onboarding')({
  beforeLoad: async () => {
    if (!isSupabaseConfigured()) throw redirect({ to: '/setup', statusCode: 307 });
    const user = await getCurrentUser();
    if (!user) throw redirect({ to: '/login', statusCode: 307 });
    if (!user.needsProfileSetup) throw redirect({ to: ROUTES.home, statusCode: 307 });
  },
  loader: async () => {
    const user = await getCurrentUser();
    return {
      storageId: user?.profile?.id || user?.id || 'preview',
      accountType: user?.accountType || null,
    };
  },
  head: () => publicHead({ title: 'Set up your profile' }),
  component: OnboardingPage,
});

function OnboardingPage() {
  const data = Route.useLoaderData();
  return <OnboardingForm storageId={data.storageId} accountType={data.accountType} />;
}
