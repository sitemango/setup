import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { PageHeader, Notice } from '@/components/ui';
import { AchievementForm } from '@/components/profile/AchievementForm';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Add achievement. Port of `app/(shell)/(app)/profile/achievements/new/page.js`. */
export const Route = createFileRoute('/profile/achievements/new')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const db = await getServerClient();
      const flag = await db.rpc('feature_enabled', { p_key: 'achievements' });
      if (flag.error || flag.data !== true) throw notFound();
      return { username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Add achievement' }),
  component: NewAchievementPage,
});

function NewAchievementPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Add achievement" back={{ href: '/profile', label: 'Profile' }} />
        <Notice tone="neutral">This will be shown as a self-reported achievement to signed-in students.</Notice>
        <AchievementForm username={username} />
      </div>
    </Shell>
  );
}
