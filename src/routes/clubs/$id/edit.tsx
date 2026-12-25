import { createFileRoute, notFound } from '@tanstack/react-router';
import { SpaceGallery } from '@/components/campus/SpaceGallery';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { getCommunityById, getCommunityMembership } from '@/lib/data/campus';
import { ROUTES, UUID_REGEX } from '@/lib/constants';
import { PageHeader, Notice } from '@/components/ui';
import { ClubSettingsForm } from '@/components/clubs/ClubSettingsForm';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Stable edit URL; it renders the same working form as Manage → Settings. Port of `app/(shell)/(app)/clubs/[id]/edit/page.js`. */
export const Route = createFileRoute('/clubs/$id/edit')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const actor = toActor(user);
      const club = await getCommunityById(supabase, params.id);
      if (!club || club.kind !== 'club') throw notFound();
      const membership = await getCommunityMembership(supabase, club.id, user.profile.id);
      const isStaff = can(actor, 'manage_clubs') || can(actor, 'moderate_communities') || can(actor, 'moderate_all');
      const canManage = isStaff || (membership?.status === 'active' && ['owner', 'moderator'].includes(membership.role));
      if (!canManage) throw notFound();

      return { club, username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Edit club' }),
  component: EditClubPage,
});

function EditClubPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { club, username } = data;

  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Edit club"
          eyebrow={club.name}
          description="Update what students see. The club link, catalogue provenance and verification state do not change here."
          back={{ href: ROUTES.clubManage(club.id, 'settings'), label: 'Club management' }}
        />
        {club.status !== 'published' ? (
          <Notice tone="warning" icon="flag">This club is {club.status}. It stays hidden from the board until staff publish it.</Notice>
        ) : null}
        <SpaceGallery postId={club.id} manage username={username} /><ClubSettingsForm club={club} cancelHref={ROUTES.club(club.slug)} />
      </div>
    </Shell>
  );
}
