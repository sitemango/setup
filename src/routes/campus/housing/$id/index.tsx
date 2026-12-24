import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { UUID_REGEX } from '@/lib/constants';
import { PageHeader, Card, Badge } from '@/components/ui';
import { HousingGallery } from '@/components/campus/HousingGallery';
import { PostActionsRow } from '@/components/campus/PostActionsRow';
import { OwnBoardActions } from '@/components/campus/OwnBoardActions';
import { LinkifiedText } from '@/components/content/LinkifiedText';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Housing detail. Port of `app/(shell)/(app)/campus/housing/[id]/page.js`. */
export const Route = createFileRoute('/campus/housing/$id/')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const db = await getServerClient();
      const { data: record, error } = await db
        .from('housing_posts')
        .select('id, creator_id, status, description, title, area, room_type, budget, available_from')
        .eq('id', params.id)
        .maybeSingle();
      if (error || !record) throw notFound();
      const actor = toActor(user);
      const owner = record.creator_id === user.profile.id;
      return { record, owner, canReport: can(actor, 'report_content'), canMessage: can(actor, 'send_messages') };
    },
  }),
  head: () => publicHead({ title: 'Housing' }),
  component: HousingDetailPage,
});

function HousingDetailPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { record, owner, canReport, canMessage } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title={record.title} back={{ href: '/campus/housing', label: 'Housing' }} />
        <div className="flex flex-wrap gap-2">
          {record.status !== 'published' ? <Badge tone="danger">{record.status}</Badge> : null}
          {[record.area, record.room_type, record.budget ? `₹${record.budget}` : null, record.available_from ? `Available from ${record.available_from}` : null]
            .filter(Boolean)
            .map((item) => (
              <Badge key={item}>{item}</Badge>
            ))}
        </div>
        <Card className="p-4"><p className="user-text whitespace-pre-wrap"><LinkifiedText text={record.description} /></p></Card>
        <HousingGallery postId={record.id} />
        <PostActionsRow creatorId={record.creator_id} isOwner={owner} canReport={canReport} canMessage={canMessage} reportType="housing_post" reportRef={record.id} />
        {owner ? <OwnBoardActions type="housing" id={record.id} editHref={`/campus/housing/${record.id}/edit`} /> : null}
      </div>
    </Shell>
  );
}
