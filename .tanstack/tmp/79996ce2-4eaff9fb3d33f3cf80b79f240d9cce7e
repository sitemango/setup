import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { can, isInstitutional, toActor } from '@/lib/permissions/authorization';
import { ROUTES } from '@/lib/constants';
import { HomeFeedClient } from '@/components/home/HomeFeedClient';
import { HomeAreas, HomeCoda } from '@/components/home/HomePulse';
import { HomeFeatureTiles } from '@/components/home/HomeFeatureTiles';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/**
 * Home (port of `app/(shell)/(app)/home/page.js`). The authenticated landing:
 * a personalized feed + contextual rail. Feed/rail data load after hydration
 * through an authenticated no-store endpoint; the SSR renders the shell and
 * the client's initial state. Gated by `requireUser` (shellLoader gate) so the
 * frame is always the authenticated one.
 */

/** Modules worth one tap from the contextual rail — real destinations. */
const QUICK_LINKS = [
  { href: '/campus/noticeboard', label: 'Noticeboard', icon: 'megaphone' },
  { href: '/campus/events', label: 'Events', icon: 'calendar' },
  { href: '/campus/lost-found', label: 'Lost & found', icon: 'search' },
  { href: '/explore/resources', label: 'Resources', icon: 'book' },
  { href: '/explore/opportunities', label: 'Opportunities', icon: 'trend' },
  { href: ROUTES.clubs, label: 'Clubs', icon: 'star' },
  { href: ROUTES.gigs, label: 'Gigs', icon: 'briefcase' },
];

export const Route = createFileRoute('/home')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const actor = toActor(user);
      const profile = user.profile;
      const userId = profile.id;
      const institutional = isInstitutional(actor);
      const quickLinks = institutional
        ? QUICK_LINKS
        : QUICK_LINKS.filter((link) => link.href !== '/campus/noticeboard');
      const homeUser = { profile: { username: profile.username, display_name: profile.display_name } };
      return {
        userId,
        homeUser,
        canPost: can(actor, 'create_posts'),
        canModerate: can(actor, 'remove_posts'),
        division: profile.division,
        institutional,
        quickLinks,
      };
    },
  }),
  head: () =>
    publicHead({
      title: 'Home',
      robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
    }),
  component: HomePage,
});

function HomePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { userId, homeUser, canPost, canModerate, division, institutional, quickLinks } = data;
  return (
    <Shell frame={frame}>
      <div className="home-stage">
        <HomeFeedClient
          key={userId}
          user={homeUser}
          userId={userId}
          currentUserId={userId}
          canPost={canPost}
          canModerate={canModerate}
          heroFeatures={<HomeFeatureTiles division={division} institutional={institutional} />}
          afterFeed={<HomeAreas />}
          quickLinks={quickLinks}
        />
        <HomeCoda>
          Campus+ is an unofficial student project — no algorithmic ranking, no AI, no advertising. Feed order is
          deterministic and configured in the database.
        </HomeCoda>
      </div>
    </Shell>
  );
}
