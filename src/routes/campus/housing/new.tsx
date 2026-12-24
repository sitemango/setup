import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { can, toActor } from '@/lib/permissions/authorization';
import { PageHeader, Notice } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { createHousingPost } from '@/lib/actions/campus';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Create a housing post (spec §32). Port of `app/(shell)/(app)/campus/housing/new/page.js`. */
export const Route = createFileRoute('/campus/housing/new')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const canCreate = can(toActor(user), 'create_housing_post');
      return { canCreate, username: user.profile?.username };
    },
  }),
  head: () => publicHead({ title: 'Post housing' }),
  component: NewHousingPage,
});

function NewHousingPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { canCreate, username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        {!canCreate ? (
          <>
            <PageHeader title="Post housing" back={{ href: '/campus/housing', label: 'Housing' }} />
            <Notice tone="warning" icon="lock">Your account cannot post housing right now.</Notice>
          </>
        ) : (
          <>
            <PageHeader
              title="Post housing"
              description="Describe what you have or what you need. Arrange visits in messages."
              back={{ href: '/campus/housing', label: 'Housing' }}
            />
            <ActionForm
              action={createHousingPost}
              housingAttachments={username}
              submitLabel="Publish post"
              successMessage="Published."
              redirectTo="/campus/housing"
              resetOnSuccess={false}
              cancelHref="/campus/housing"
              fields={[
                { name: 'title', label: 'Title', required: true, maxLength: 140, placeholder: 'Single room in Wakad, 10 min from campus' },
                { name: 'description', label: 'Description', type: 'textarea', required: true, maxLength: 1000 },
                { name: 'area', label: 'Area / locality', required: true, maxLength: 120, placeholder: 'Wakad' },
                { name: 'budget', label: 'Monthly budget (₹)', type: 'number', min: 0, step: '100' },
                {
                  name: 'room_type',
                  label: 'Room type',
                  type: 'select',
                  options: [
                    { value: 'single', label: 'Single' },
                    { value: 'shared', label: 'Shared' },
                    { value: 'pg', label: 'PG' },
                    { value: 'flat', label: 'Flat' },
                    { value: 'hostel', label: 'Hostel' },
                    { value: 'other', label: 'Other' },
                  ],
                },
                { name: 'available_from', label: 'Available from', type: 'date' },
              ]}
            />
            <Notice tone="neutral" icon="shield">
              Do not pay any deposit before visiting. Report anything that looks like a scam.
            </Notice>
          </>
        )}
      </div>
    </Shell>
  );
}
