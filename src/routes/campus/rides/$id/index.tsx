import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { UUID_REGEX } from '@/lib/constants';
import { PageHeader, Card, Badge } from '@/components/ui';
import { RideGallery } from '@/components/campus/RideGallery';
import { PostActionsRow } from '@/components/campus/PostActionsRow';
import { OwnBoardActions } from '@/components/campus/OwnBoardActions';
import { LinkifiedText } from '@/components/content/LinkifiedText';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Ride detail. Port of `app/(shell)/(app)/campus/rides/[id]/page.js`. */
export const Route = createFileRoute('/campus/rides/$id/')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const db = await getServerClient();
      const { data: record, error } = await db
        .from('ride_posts')
        .select('id, creator_id, status, description, ride_kind, origin, destination, ride_date, ride_time, seats')
        .eq('id', params.id)
        .maybeSingle();
      if (error || !record) throw notFound();
      const actor = toActor(user);
      const owner = record.creator_id === user.profile.id;
      return { record, owner, canReport: can(actor, 'report_content'), canMessage: can(actor, 'send_messages') };
    },
  }),
  head: () => publicHead({ title: 'Ride' }),
  component: RideDetailPage,
});

function RideDetailPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { record, owner, canReport, canMessage } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title={`${record.origin} → ${record.destination}`} back={{ href: '/campus/rides', label: 'Ride' }} />
        <div className="flex flex-wrap gap-2">
          {record.status !== 'published' ? <Badge tone="danger">{record.status}</Badge> : null}
          {[record.ride_kind === 'offer' ? 'Offering a ride' : record.ride_kind === 'request' ? 'Looking for a ride' : null, record.ride_date, record.ride_time, record.seats ? `${record.seats} seats` : null]
            .filter(Boolean)
            .map((item) => (
              <Badge key={item}>{item}</Badge>
            ))}
        </div>
        <Card className="p-4"><p className="user-text whitespace-pre-wrap"><LinkifiedText text={record.description} /></p></Card>
        <RideGallery postId={record.id} />
        <PostActionsRow creatorId={record.creator_id} isOwner={owner} canReport={canReport} canMessage={canMessage} reportType="ride_post" reportRef={record.id} />
        {owner ? <OwnBoardActions type="rides" id={record.id} editHref={`/campus/rides/${record.id}/edit`} /> : null}
      </div>
    </Shell>
  );
}
