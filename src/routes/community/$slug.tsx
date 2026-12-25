import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { getCommunityBySlug } from '@/lib/data/campus';
import { ROUTES, UUID_REGEX } from '@/lib/constants';

/**
 * Canonical deep link alias.
 *
 * The specification lists `/community/<slug>` as a public deep link while the
 * application organises communities under `/communities/<slug>`. Rather than
 * duplicating the page, this route resolves the slug to its canonical URL so an
 * old or externally shared link never 404s. Port of
 * `app/community/[slug]/page.js`.
 */
export const Route = createFileRoute('/community/$slug')({
  beforeLoad: async ({ params }) => {
    await requireUser();
    const value = String(params.slug || '').toLowerCase();

    if (!value || UUID_REGEX.test(value)) throw notFound();

    const supabase = await getServerClient();
    const community = await getCommunityBySlug(supabase, value);
    if (!community) throw notFound();

    throw redirect({ href: ROUTES.community(community.slug) });
  },
  component: () => null,
});
