import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { getCurrentUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { getCommunityById } from '@/lib/data/campus';
import { getPublicClubIdentityById } from '@/lib/data/public';
import { ROUTES, UUID_REGEX } from '@/lib/constants';

/**
 * Pre-section club deep link `/campus/clubs/<uuid>`.
 *
 * Search results and notifications created before clubs had their own section
 * pointed here. Resolve the UUID, confirm it is a club, read its STORED slug
 * and forward (308) to the canonical `/c/<slug>` profile — one hop, no
 * duplicate rendering. Invalid or inaccessible identifiers get a real 404.
 * Port of `app/(shell)/(public)/campus/clubs/[id]/page.js`.
 */
export const Route = createFileRoute('/campus/clubs/$id')({
  beforeLoad: async ({ params }) => {
    const { id } = params;
    if (!UUID_REGEX.test(id)) throw notFound();

    const { item } = await getPublicClubIdentityById(id);
    let club = item;

    if (!club) {
      const user = await getCurrentUser();
      if (user?.profile) {
        const supabase = await getServerClient();
        const found = supabase ? await getCommunityById(supabase, id) : null;
        if (found && found.kind === 'club') club = found;
      }
    }

    if (!club || club.kind !== 'club' || !club.slug) throw notFound();
    throw redirect({ to: ROUTES.club(club.slug), statusCode: 308 });
  },
  component: () => null,
});
