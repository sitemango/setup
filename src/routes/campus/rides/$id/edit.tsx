import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { UUID_REGEX } from '@/lib/constants';
import { PageHeader, Notice } from '@/components/ui';
import { RideGallery } from '@/components/campus/RideGallery';
import { ActionForm } from '@/components/forms/ActionForm';
import { updateOwnCampusBoard } from '@/lib/actions/campus-board';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Edit a ride post (owner only). Port of `app/(shell)/(app)/campus/rides/[id]/edit/page.js`. */
export const Route = createFileRoute('/campus/rides/$id/edit')({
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
        .select('*')
        .eq('id', params.id)
        .eq('creator_id', user.profile.id)
        .maybeSingle();
      if (error || !record) throw notFound();
      return { record, username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Edit ride' }),
  component: EditRidePage,
});

function EditRidePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { record, username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Edit ride" back={{ href: '/campus/rides', label: 'Ride' }} />
        {record.status !== 'published' ? <Notice tone="warning" icon="flag">Editing does not change this post’s moderation status.</Notice> : null}
        <RideGallery postId={record.id} manage username={username} />
        <ActionForm
          action={updateOwnCampusBoard}
          hidden={{ id: record.id, type: 'rides' }}
          submitLabel="Save changes"
          cancelHref="/campus/rides"
          resetOnSuccess={false}
          fields={[
            { name: 'ride_kind', label: 'Ride type', type: 'select', defaultValue: record.ride_kind ?? '', options: [{ value: 'offer', label: 'Offering a ride' }, { value: 'request', label: 'Looking for a ride' }], placeholder: 'Not specified' },
            { name: 'origin', label: 'From', type: 'text', defaultValue: record.origin ?? '', maxLength: 120, required: true },
            { name: 'destination', label: 'To', type: 'text', defaultValue: record.destination ?? '', maxLength: 120, required: true },
            { name: 'ride_date', label: 'Date', type: 'date', defaultValue: record.ride_date ?? '', required: true },
            { name: 'ride_time', label: 'Time', type: 'time', defaultValue: record.ride_time ?? '' },
            { name: 'seats', label: 'Seats available', type: 'number', defaultValue: record.seats ?? '', min: 1, max: 10, step: 1 },
            { name: 'description', label: 'Details', type: 'textarea', defaultValue: record.description ?? '', maxLength: 800, required: true },
          ]}
        />
      </div>
    </Shell>
  );
}
