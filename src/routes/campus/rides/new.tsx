import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { can, toActor } from '@/lib/permissions/authorization';
import { PageHeader, Notice } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { createRidePost } from '@/lib/actions/campus';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Create a ride post (spec §32). Port of `app/(shell)/(app)/campus/rides/new/page.js`. */
export const Route = createFileRoute('/campus/rides/new')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const canCreate = can(toActor(user), 'create_ride_post');
      return { canCreate, username: user.profile?.username };
    },
  }),
  head: () => publicHead({ title: 'Post a ride' }),
  component: NewRidePage,
});

function NewRidePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { canCreate, username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        {!canCreate ? (
          <>
            <PageHeader title="Post a ride" back={{ href: '/campus/rides', label: 'Rides' }} />
            <Notice tone="warning" icon="lock">Your account cannot post rides right now.</Notice>
          </>
        ) : (
          <>
            <PageHeader
              title="Post a ride"
              description="Be specific about the time and the pickup point."
              back={{ href: '/campus/rides', label: 'Rides' }}
            />
            <ActionForm
              action={createRidePost}
              rideAttachments={username}
              submitLabel="Publish ride"
              successMessage="Published. Interested students will message you."
              redirectTo="/campus/rides"
              resetOnSuccess={false}
              cancelHref="/campus/rides"
              fields={[
                { name: 'ride_kind', label: 'Ride type', type: 'select', defaultValue: 'offer', options: [{ value: 'offer', label: 'Offering a ride' }, { value: 'request', label: 'Looking for a ride' }], placeholder: 'Not specified' },
                { name: 'origin', label: 'From', required: true, maxLength: 120, placeholder: 'PCCOE main gate' },
                { name: 'destination', label: 'To', required: true, maxLength: 120, placeholder: 'Pune airport' },
                { name: 'ride_date', label: 'Date', type: 'date', required: true },
                { name: 'ride_time', label: 'Time', type: 'time' },
                { name: 'seats', label: 'Seats available', type: 'number', min: 1, max: 10, step: '1' },
                { name: 'description', label: 'Details', type: 'textarea', required: true, maxLength: 800 },
              ]}
            />
            <Notice tone="neutral" icon="shield">
              Share only what is needed to coordinate. Never share bank details in a ride post.
            </Notice>
          </>
        )}
      </div>
    </Shell>
  );
}
