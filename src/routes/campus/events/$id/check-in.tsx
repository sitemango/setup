import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { UUID_REGEX } from '@/lib/constants';
import { Card, PageHeader } from '@/components/ui';
import { EventCheckIn } from '@/components/events/EventCheckIn';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Event check-in (organizer). Port of `app/(shell)/(app)/campus/events/[id]/check-in/page.js`. */
export const Route = createFileRoute('/campus/events/$id/check-in')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      await requireUser();
      const db = await getServerClient();
      const { data, error } = await db.rpc('has_event_permission', { p_event: params.id, p_permission: 'manage_checkin' });
      if (error || !data) throw notFound();
      return { id: params.id };
    },
  }),
  head: () => publicHead({ title: 'Event check-in' }),
  component: CheckInPage,
});

function CheckInPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { id } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Event check-in" back={{ href: `/campus/events/${id}`, label: 'Event' }} />
        <Card className="p-4"><EventCheckIn eventId={id} /></Card>
      </div>
    </Shell>
  );
}
