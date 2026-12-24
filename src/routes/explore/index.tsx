import { createFileRoute } from '@tanstack/react-router';
import { listPublicClubs, getPublicClubIdentities } from '@/lib/data/public';
import { listPublishedEvents } from '@/lib/data/public-cache';
import { publicClubs, selectClubs, upcomingEvents, interestLinks } from '@/lib/explore/campus-discovery';
import { CampusDiscovery } from '@/components/explore/CampusDiscovery';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { ROUTES, TRENDING_WINDOW_HOURS } from '@/lib/constants';
import { PageHeader, EmptyState, SectionHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icons';
import { SearchResults } from '@/components/search/SearchResults';
import { LiveFeedSync } from '@/components/social/LiveFeedSync';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';
import { compactNumber } from '@/lib/utils';

/**
 * Explore (spec §16, §17) — the discovery hub. Port of
 * `app/(shell)/(app)/explore/page.js`. Two modes by address: `?q=` (SEARCH,
 * SearchResults from the server) and no q (BROWSE, bounded public selection +
 * deterministic trending). Auth gate only. The `hosts` Map is flattened to a
 * plain object for the loader payload.
 */

/** Scope shortcuts are search links — they set `?q=`'s scope, not a filter. */
const SCOPED_SEARCHES = [
  { href: '/explore?scope=people', label: 'People' },
  { href: '/explore?scope=discussions', label: 'Discussions' },
  { href: '/explore?scope=events', label: 'Events' },
  { href: '/explore?scope=marketplace', label: 'Marketplace' },
  { href: '/explore?scope=study', label: 'Study requests' },
];

export const Route = createFileRoute('/explore/')({
  loader: shellLoader({
    gate: true,
    data: async ({ search }) => {
      await requireUser();
      const query = typeof search.q === 'string' ? search.q.slice(0, 80) : '';
      const scope = typeof search.scope === 'string' ? search.scope : 'all';

      if (query.trim().length >= 2) {
        return { mode: 'search', query, scope };
      }

      const supabase = await getServerClient();
      const [trendingResult, clubResult, eventResult] = await Promise.all([
        supabase.rpc('trending_posts', { p_limit: 5, p_hours: TRENDING_WINDOW_HOURS }),
        listPublicClubs({ order: 'name', limit: 30 }),
        listPublishedEvents({ limit: 30, upcoming: true }),
      ]);
      const trending = trendingResult.data;
      const clubs = publicClubs(clubResult.items);
      const events = upcomingEvents(eventResult.items);
      const identities = await getPublicClubIdentities(events.map((event) => event.club_id));
      const hostsObj = Object.fromEntries(publicClubs(identities.items).map((club) => [club.id, club]));

      return {
        mode: 'browse',
        trending,
        selectedClubs: selectClubs(clubs, 4),
        events,
        hosts: hostsObj,
        interests: interestLinks(clubs),
        clubsUnavailable: Boolean(clubResult.unavailable),
        eventsUnavailable: Boolean(eventResult.unavailable),
      };
    },
  }),
  head: () => publicHead({ title: 'Explore' }),
  component: ExplorePage,
});

function ExplorePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;

  if (data.mode === 'search') {
    return (
      <Shell frame={frame}>
        <div className="flex flex-col gap-4">
          <PageHeader title="Explore" description={`Results for “${data.query}”`} />
          <SearchResults key={JSON.stringify([data.query, data.scope])} initialQuery={data.query} initialScope={data.scope} />
        </div>
      </Shell>
    );
  }

  const { trending, selectedClubs, events, hosts, interests, clubsUnavailable, eventsUnavailable } = data;
  // hosts was serialized as a plain object; CampusDiscovery expects a Map.
  const hostsMap = new Map(Object.entries(hosts));

  return (
    <Shell frame={frame}>
      <div className="campus-experience campus-experience--explore flex flex-col gap-6">
        <LiveFeedSync />
        <PageHeader title="Explore" eyebrow="Your campus, in motion" description="Find your people, follow what is happening, and uncover the next thing worth joining." />
        <form action="/explore" method="get" role="search" className="discover-search">
          <button type="submit" className="discover-search__icon" aria-label="Search Campus+"><Icon name="search" size={19} /></button>
          <label className="sr-only" htmlFor="campus-discovery-query">Search Campus+</label>
          <input id="campus-discovery-query" name="q" type="search" minLength={2} maxLength={80} placeholder="Try robotics, open mic, study partners…" />
          <span className="discover-search__hint">Search campus life</span>
        </form>
        <CampusDiscovery clubs={selectedClubs} events={events} hosts={hostsMap} interests={interests} clubsUnavailable={clubsUnavailable} eventsUnavailable={eventsUnavailable} />

        <section aria-label="Trending" className="flex flex-col gap-3">
          <SectionHeader
            title="Trending now"
            description="Deterministic score from reactions and comments in the recent window — no algorithm, no AI."
          />
          {trending?.length ? (
            <ul className="card divide-y divide-line">
              {trending.map((item) => (
                <li key={item.id}>
                  <a href={ROUTES.post(item.id)} className="flex items-start gap-3 p-3 hover:bg-canvas hover:no-underline">
                    <Icon name="sparkle" size={16} className="mt-0.5 shrink-0 text-muted" />
                    <span className="min-w-0">
                      <span className="block truncate text-[0.875rem] font-medium">
                        {item.title || (item.body ? `${item.body.slice(0, 90)}…` : 'Post')}
                      </span>
                      <span className="mt-0.5 block text-2xs text-muted">
                        @{item.username} · {compactNumber(item.reaction_count)} reactions · {compactNumber(item.comment_count)} comments
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon="sparkle"
              title="No trending posts yet"
              description={`Trending is computed from real reactions and comments in the last ${TRENDING_WINDOW_HOURS} hours.`}
            />
          )}
        </section>

        <section aria-label="Search a specific scope" className="card flex flex-wrap items-center gap-2 p-3.5">
          <p className="text-[0.8125rem] text-muted">Looking for one kind of thing?</p>
          <div className="flex flex-wrap gap-1.5">
            {SCOPED_SEARCHES.map((item) => (
              <a key={item.href} href={item.href} className="chip" data-active="false">
                {item.label}
              </a>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  );
}
