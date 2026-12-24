import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { UUID_REGEX } from '@/lib/constants';
import { PageHeader, Notice } from '@/components/ui';
import { LostFoundGallery } from '@/components/campus/LostFoundGallery';
import { ActionForm } from '@/components/forms/ActionForm';
import { updateOwnCampusBoard } from '@/lib/actions/campus-board';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Edit a lost & found report (owner only). Port of `app/(shell)/(app)/campus/lost-found/[id]/edit/page.js`. */
export const Route = createFileRoute('/campus/lost-found/$id/edit')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const db = await getServerClient();
      const { data: item, error } = await db
        .from('lost_found')
        .select('id,creator_id,kind,title,description,location,occurred_on,status')
        .eq('id', params.id)
        .eq('creator_id', user.profile.id)
        .maybeSingle();
      if (error || !item) throw notFound();
      return { item, username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Edit item report' }),
  component: EditReportPage,
});

function EditReportPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { item, username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Edit item report" back={{ href: `/campus/lost-found/${item.id}`, label: 'Report' }} />
        {item.status !== 'published' ? <Notice tone="warning">Editing does not change moderation status.</Notice> : null}
        <LostFoundGallery reportId={item.id} manage username={username} />
        <ActionForm
          action={updateOwnCampusBoard}
          hidden={{ id: item.id, type: 'lostfound', kind: item.kind }}
          resetOnSuccess={false}
          cancelHref={`/campus/lost-found/${item.id}`}
          fields={[
            { name: 'title', label: 'Item', required: true, maxLength: 140, defaultValue: item.title },
            { name: 'description', label: 'Details', type: 'textarea', required: true, maxLength: 1000, defaultValue: item.description },
            { name: 'location', label: 'Where', maxLength: 120, defaultValue: item.location || '' },
            { name: 'occurred_on', label: 'Date', type: 'date', defaultValue: item.occurred_on || '' },
          ]}
        />
      </div>
    </Shell>
  );
}
