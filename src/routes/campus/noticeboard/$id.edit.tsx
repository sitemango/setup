import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { UUID_REGEX } from '@/lib/constants';
import { PageHeader } from '@/components/ui';
import { NoticeGallery } from '@/components/campus/NoticeGallery';
import { NoticeForm } from '@/components/campus/NoticeForm';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/**
 * Edit a notice / archive record. Port of
 * `app/(shell)/(app)/campus/noticeboard/[id]/edit/page.js`. Staff-only
 * (manage_notices): a non-staff user (or an unknown id) gets 404. Renders the
 * attachment gallery in manage mode plus the edit form.
 */
export const Route = createFileRoute('/campus/noticeboard/$id/edit')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      if (!can(toActor(user), 'manage_notices')) throw notFound();
      const db = await getServerClient();
      const { data: notice, error } = await db
        .from('notices')
        .select('id,title,body,category,importance,pinned,expires_at,status')
        .eq('id', params.id)
        .maybeSingle();
      if (error || !notice) throw notFound();
      return { notice, username: user.profile?.username };
    },
  }),
  head: () => publicHead({ title: 'Edit notice' }),
  component: EditNoticePage,
});

function EditNoticePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { notice, username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Edit notice" back={{ href: '/campus/noticeboard/manage', label: 'Manage notices' }} />
        <NoticeGallery postId={notice.id} manage username={username} />
        <NoticeForm notice={notice} />
      </div>
    </Shell>
  );
}
