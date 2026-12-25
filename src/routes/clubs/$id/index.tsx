import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { getCurrentUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { getCommunityById } from '@/lib/data/campus';
import { getPublicClubIdentityById } from '@/lib/data/public';
import { ROUTES, UUID_REGEX } from '@/lib/constants';

/**
 * Legacy `/clubs/<uuid>` compatibility route. Port of
 * `app/(shell)/(public)/clubs/[id]/page.js`.
 *
 * Old bookmarks, pre-migration-041 notifications and cached search results
 * address clubs by UUID. Resolve the UUID, confirm it is a club, read its
 * STORED `communities.slug` and issue a permanent 308 redirect to the
 * canonical `/c/<slug>` profile. It never looks up by slug or invents a slug
 * from a name, and never renders club content. Unlisted clubs a signed-in
 * student may view under RLS also resolve; a guest gets a 404 (the same
 * boundary the canonical page applies).
 *
 * Lives at `$id/index` so the sibling management routes (`$id/edit`,
 * `$id/manage`) keep their own addresses instead of being swallowed by the
 * redirect.
 */
export const Route = createFileRoute('/clubs/$id/')({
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
