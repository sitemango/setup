import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { getListing, listCategories } from '@/lib/data/marketplace';
import { ROUTES, UUID_REGEX, LIMITS, MARKETPLACE_CONDITIONS } from '@/lib/constants';
import { PageHeader, Notice } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { MarketplaceGallery } from '@/components/marketplace/MarketplaceGallery';
import { can, toActor } from '@/lib/permissions/authorization';
import { updateListing } from '@/lib/actions/marketplace';
import { publicHead } from '@/src/compat/head';
import { shellLoader, Shell } from '@/src/shell';

/**
 * Edit a listing (spec §18). Only the seller can reach this page; the server
 * action re-checks ownership through RLS, so the guard below is convenience,
 * not security.
 */
export const Route = createFileRoute('/market/listing/$id/edit')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const { id } = params;
      const user = await requireUser();
      const supabase = await getServerClient();
      const listing = await getListing(supabase, id);
      if (!listing) throw notFound();

      const actor = toActor(user);
      const allowed =
        listing.seller_id === user.profile.id ||
        can(actor, 'moderate_marketplace') ||
        can(actor, 'moderate_all');

      let options: { value: string; label: string }[] = [];
      if (allowed) {
        const categories = await listCategories(supabase, { scope: 'marketplace' });
        options = categories.map((category) => ({ value: category.id, label: category.name }));
      }

      return { listing, allowed, options, username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Edit listing' }),
  component: EditListingPage,
});

function EditListingPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { listing } = data;

  if (!data.allowed) {
    return (
      <Shell frame={frame}>
        <div className="flex flex-col gap-4">
          <PageHeader title="Edit listing" back={{ href: ROUTES.listing(listing.id), label: 'Listing' }} />
          <Notice tone="warning" icon="lock">
            Only the seller can edit this listing.
          </Notice>
        </div>
      </Shell>
    );
  }

  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Edit listing"
          description={listing.title}
          back={{ href: ROUTES.listing(listing.id), label: 'Listing' }}
        />
        {process.env.CAMPUS_MARKET_ATTACHMENTS_ENABLED === '1' && process.env.CAMPUS_STORAGE_V3_ENABLED === '1' ? (
          <MarketplaceGallery listingId={listing.id} username={data.username} manage />
        ) : null}
        <ActionForm
          action={updateListing}
          hidden={{ id: listing.id }}
          submitLabel="Save changes"
          successMessage="Listing updated."
          resetOnSuccess={false}
          redirectTo={ROUTES.listing(listing.id)}
          fields={[
            { name: 'title', label: 'Title', required: true, maxLength: LIMITS.listing.title.max, defaultValue: listing.title },
            {
              name: 'description',
              label: 'Description',
              type: 'textarea',
              required: true,
              maxLength: LIMITS.listing.description.max,
              defaultValue: listing.description,
            },
            {
              name: 'category_id',
              label: 'Category',
              type: 'select',
              required: true,
              defaultValue: listing.category_id || '',
              options: data.options,
            },
            { name: 'price', label: 'Price (₹)', type: 'number', min: 0, defaultValue: listing.price ?? '' },
            { name: 'is_free', label: 'This is a free item', type: 'checkbox', defaultChecked: listing.is_free },
            { name: 'is_negotiable', label: 'Price is negotiable', type: 'checkbox', defaultChecked: listing.is_negotiable },
            {
              name: 'condition',
              label: 'Condition',
              type: 'select',
              defaultValue: listing.condition || 'good',
              options: MARKETPLACE_CONDITIONS.filter((item) => item.value !== 'not_applicable'),
            },
            { name: 'location', label: 'Location', maxLength: LIMITS.listing.location.max, defaultValue: listing.location || '' },
            {
              name: 'contact_note',
              label: 'Note for interested students',
              maxLength: 200,
              defaultValue: '',
            },
          ]}
        />
        <Notice tone="warning" icon="lock">
          The contact note on file is not shown here; entering a value replaces it. Everything else stays
          exactly as you wrote it.
        </Notice>
      </div>
    </Shell>
  );
}
