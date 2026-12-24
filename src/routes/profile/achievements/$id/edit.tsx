import { createFileRoute, notFound } from '@tanstack/react-router';
import { AchievementGallery } from '@/components/campus/AchievementGallery';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { UUID_REGEX } from '@/lib/constants';
import { PageHeader, Notice } from '@/components/ui';
import { AchievementForm } from '@/components/profile/AchievementForm';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Edit achievement. Port of `app/(shell)/(app)/profile/achievements/[id]/edit/page.js`. */
export const Route = createFileRoute('/profile/achievements/$id/edit')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const db = await getServerClient();
      const { data: item, error } = await db
        .from('profile_achievements')
        .select('id,title,description,category,achieved_on,status')
        .eq('id', params.id)
        .eq('owner_id', user.profile.id)
        .maybeSingle();
      if (error || !item) throw notFound();
      return { item, username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Edit achievement' }),
  component: EditAchievementPage,
});

function EditAchievementPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { item, username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Edit achievement" back={{ href: '/profile', label: 'Profile' }} />
        {item.status !== 'published' ? <Notice tone="warning">Editing does not change moderation status.</Notice> : null}
        <AchievementGallery postId={item.id} manage username={username} />
        <AchievementForm item={item} />
      </div>
    </Shell>
  );
}
