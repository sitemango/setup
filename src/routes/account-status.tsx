import { createFileRoute, redirect } from '@tanstack/react-router';
import { getCurrentUser, BLOCKED_STATUSES } from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/config';
import { formatDateTime } from '@/lib/utils';
import { Notice } from '@/components/ui';
import { PublicShell } from '@/components/layout/PublicShell';
import { Icon } from '@/components/ui/icons';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { publicHead } from '@/src/compat/head';

/**
 * Where suspended/banned/deactivated students land (spec §83). Port of
 * `app/account-status/page.js`.
 *
 * The message is deliberately plain: the account state is enforced server-side
 * everywhere, so there is nothing to work around and nothing to hide. Every
 * non-blocked / signed-out / unconfigured visitor is redirected; only a real
 * Campus+ profile in a blocked state renders the screen (the baseline is that
 * blocked-student capture).
 */
export const Route = createFileRoute('/account-status')({
  beforeLoad: async () => {
    if (!isSupabaseConfigured()) throw redirect({ to: '/setup', statusCode: 307 });
    const user = await getCurrentUser();
    if (!user) throw redirect({ to: '/login', statusCode: 307 });
    if (!BLOCKED_STATUSES.includes(user.accountStatus)) {
      throw redirect({ to: user.needsProfileSetup ? '/onboarding' : '/home', statusCode: 307 });
    }
  },
  loader: async () => {
    const user = await getCurrentUser();
    return {
      accountStatus: user?.accountStatus ?? null,
      statusReason: user?.profile?.status_reason ?? null,
      suspendedUntil: user?.suspendedUntil ?? null,
    };
  },
  head: () => publicHead({ title: 'Account unavailable' }),
  component: AccountStatusPage,
});

function AccountStatusPage() {
  const { accountStatus, statusReason, suspendedUntil } = Route.useLoaderData();
  const copy = {
    suspended: 'Your account is suspended.',
    banned: 'Your account has been banned.',
    deactivated: 'Your account is deactivated.',
    deleted: 'Your account is closed.',
  };

  return (
    <PublicShell
      eyebrow="Account unavailable"
      title={copy[accountStatus] || 'Account unavailable'}
      description="You can still see this message, but Campus+ is read-only or unavailable for this account."
      width="sm"
    >
      {statusReason ? (
        <Notice tone="warning" className="mt-5" icon="shield">
          <p className="font-medium text-ink">Reason given</p>
          <p className="mt-1">{statusReason}</p>
        </Notice>
      ) : null}

      {suspendedUntil ? (
        <p className="mt-4 text-[0.8125rem] text-muted">
          The suspension lifts automatically on {formatDateTime(suspendedUntil)}.
        </p>
      ) : null}

      <Notice tone="neutral" className="mt-5" icon="mail">
        Think this is a mistake? Use the contact details in the{' '}
        <a href="/campus/help" className="text-ink underline">
          help directory
        </a>{' '}
        to reach the campus team.
      </Notice>

      <p className="mt-6 flex items-center gap-2 text-2xs text-muted">
        <Icon name="lock" size={14} />
        Account state is enforced by the database, not by this screen.
      </p>

      <div className="mt-8">
        <SignOutButton />
      </div>
    </PublicShell>
  );
}
