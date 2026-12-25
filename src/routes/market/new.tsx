import { createFileRoute, redirect } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { listCategories } from '@/lib/data/marketplace';
import { ROUTES, LIMITS, MARKETPLACE_CONDITIONS } from '@/lib/constants';
import { PageHeader, Notice } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { createListing } from '@/lib/actions/marketplace';
import { publicHead } from '@/src/compat/head';
import { shellLoader, Shell } from '@/src/shell';

/**
 * Create a listing (spec §18). Text only: a title, a description, a price, an
 * optional location and a contact note that only interested students ever see.
 * Gigs moved to `/gigs/new` — old `?type=gig` links redirect there.
 */
export const Route = createFileRoute('/market/new')({
  beforeLoad: ({ location }) => {
    const search = (location?.search ?? {}) as Record<string, unknown>;
    // Gigs have their own form now (/gigs/new). Keep old links working.
    if (search.type === 'gig') throw redirect({ href: ROUTES.gigNew });
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params, search }) => {
      const user = await requireUser();
      const actor = toActor(user);
      const allowed = can(actor, 'create_marketplace_listing');

      let options: { value: string; label: string }[] = [];
      if (allowed) {
        const supabase = await getServerClient();
        const categories = await listCategories(supabase, { scope: 'marketplace' });
        options = categories.map((category) => ({ value: category.id, label: category.name }));
      }

      return { allowed, options, username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'New listing' }),
  component: NewListingPage,
});

function NewListingPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;

  if (!data.allowed) {
    return (
      <Shell frame={frame}>
        <div className="flex flex-col gap-4">
          <PageHeader title="Sell something" back={{ href: ROUTES.market, label: 'Market' }} />
          <Notice tone="warning" icon="lock">
            Your account cannot create listings right now.
          </Notice>
        </div>
      </Shell>
    );
  }

  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Sell or give away"
          description="Describe the item honestly and add product photos if you like."
          back={{ href: ROUTES.market, label: 'Market' }}
        />

        <ActionForm
          action={createListing}
          marketplaceImages={data.username}
          submitLabel="Publish listing"
          pendingLabel="Publishing…"
          successMessage="Your listing is live. Interested students can now reach you."
          cancelHref={ROUTES.market}
          fields={[
            { name: 'title', label: 'Title', required: true, maxLength: LIMITS.listing.title.max, placeholder: 'Casio FX-991 calculator' },
            { name: 'description', label: 'Description', type: 'textarea', required: true, maxLength: LIMITS.listing.description.max },
            { name: 'category_id', label: 'Category', type: 'select', required: true, options: data.options },
            { name: 'price', label: 'Price (₹)', type: 'number', min: 0, step: '1', hint: 'Leave empty for free items — tick the free box below.' },
            { name: 'is_free', label: 'This is a free item', type: 'checkbox' },
            { name: 'is_negotiable', label: 'Price is negotiable', type: 'checkbox' },
            {
              name: 'condition',
              label: 'Condition',
              type: 'select',
              options: MARKETPLACE_CONDITIONS.filter((item) => item.value !== 'not_applicable'),
              defaultValue: 'good',
            },
            { name: 'location', label: 'Location', maxLength: LIMITS.listing.location.max, placeholder: 'PCCOE library, Block A' },
            {
              name: 'contact_note',
              label: 'Note for interested students',
              maxLength: 200,
              hint: 'Only shown after someone taps "I\'m interested". Still, keep it campus-appropriate.',
            },
          ]}
        />

        <Notice tone="neutral" icon="shield">
          Never share passwords or banking details in a listing. Campus+ is a campus marketplace — no
          payments are processed here.
        </Notice>
      </div>
    </Shell>
  );
}
