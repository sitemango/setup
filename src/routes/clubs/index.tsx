import { createFileRoute } from '@tanstack/react-router';
import { getCurrentUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { listCommunities, countClubsByCategory } from '@/lib/data/campus';
import { listPendingCommunityJoinRequests } from '@/lib/data/clubs';
import { listPublicClubs, countPublicClubsByCategory } from '@/lib/data/public';
import { ROUTES, CLUB_CATEGORIES, CLUB_SORTS, CLUB_ORGANIZATION_TYPES, CLUB_DIRECTORY_STATES } from '@/lib/constants';
import { publicMetadata } from '@/lib/seo';
import { hasVerifiedRecruitment } from '@/lib/discovery/public';
import { publicHead } from '@/src/compat/head';
import { shellLoader, Shell } from '@/src/shell';
import { Button, EmptyState, LinkButton, Notice, PageHeader, SectionHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icons';
import { FilterDisclosure } from '@/components/filters/FilterDisclosure';
import { SpaceGallery } from '@/components/campus/SpaceGallery';
import { ClubCard } from '@/components/clubs/ClubCard';
import { ShareButton } from '@/components/social/ShareButton';

/** Membership states are only meaningful to a signed-in student. */
const GUEST_STATES = CLUB_DIRECTORY_STATES.filter((entry) =>
  ['all', 'recruiting', 'unassigned'].includes(entry.value),
);

/**
 * The club directory — ONE implementation for guests and students (port of
 * `app/(shell)/(public)/clubs/page.js`). The catalogue is a shared,
 * viewer-independent read; viewer-specific joined/pending state is fetched
 * separately and the final filtered list is computed in the loader so the
 * component only receives serializable data. Search params come from
 * `ctx.location.search`; the shell frame comes from `shellLoader`.
 */

export const Route = createFileRoute('/clubs/')({
  loader: shellLoader({
    data: async ({ search }) => {
      const q = typeof search.q === 'string' && search.q.trim().length >= 2 ? search.q.trim() : null;
      const category = CLUB_CATEGORIES.some((entry) => entry.value === search.category) ? search.category : null;
      const organizationType = CLUB_ORGANIZATION_TYPES.some((entry) => entry.value === search.type) ? search.type : null;
      const sort = CLUB_SORTS.some((entry) => entry.value === search.sort) ? search.sort : 'members';

      const user = await getCurrentUser();
      const viewer = user?.profile ? user : null;
      const allowedStates = viewer ? CLUB_DIRECTORY_STATES : GUEST_STATES;
      const requestedState = allowedStates.some((entry) => entry.value === search.state) ? search.state : 'all';
      const state = requestedState;

      let directory = { items: [], unavailable: true };
      let counts = { counts: {}, total: 0, unavailable: true };
      const joined = new Set();
      const pending = new Set();

      if (viewer) {
        const supabase = await getServerClient();
        if (supabase) {
          const [list, categoryCounts, memberships, pendingRequests] = await Promise.all([
            listCommunities(supabase, { kind: 'club', q, category, organizationType, order: sort, limit: 500 }),
            countClubsByCategory(supabase),
            supabase.from('community_members').select('community_id').eq('user_id', viewer.profile.id).eq('status', 'active').limit(300),
            listPendingCommunityJoinRequests(supabase, viewer.profile.id),
          ]);
          directory = list;
          counts = categoryCounts;
          for (const row of memberships.data || []) joined.add(row.community_id);
          for (const row of pendingRequests) pending.add(row.community_id);
        }
      } else {
        [directory, counts] = await Promise.all([
          listPublicClubs({ q, category, organizationType, order: sort, limit: 500 }),
          countPublicClubsByCategory(),
        ]);
      }

      const canCreate = viewer ? can(toActor(viewer), 'manage_clubs') : false;
      const allItems = directory.items;
      const items = allItems.filter((club) => {
        if (!viewer && (state === 'joined' || state === 'pending')) return true;
        if (state === 'joined') return joined.has(club.id);
        if (state === 'pending') return pending.has(club.id) && !joined.has(club.id);
        if (state === 'recruiting') return hasVerifiedRecruitment(club);
        if (state === 'unassigned') return !club.admin_assigned;
        return true;
      });

      return {
        q,
        category,
        organizationType,
        sort,
        state,
        isViewer: Boolean(viewer),
        hasProfile: Boolean(user),
        needsProfileSetup: Boolean(user?.needsProfileSetup),
        directoryUnavailable: Boolean(directory.unavailable),
        canCreate,
        hasFilters: Boolean(q || category || organizationType || state !== 'all' || sort !== 'members'),
        items,
        totalCount: allItems.length,
        counts,
      };
    },
  }),
  head: ({ location }) => {
    const hasQuery = location?.searchStr ? location.searchStr.length > 1 : false;
    return publicHead(
      publicMetadata({
        title: 'PCCOE Clubs & Student Organizations',
        description:
          'Explore student clubs, collegiate teams, technical communities, sports groups and student organizations at PCCOE through Campus+.',
        canonical: ROUTES.clubs,
        index: !hasQuery,
      }),
    );
  },
  component: ClubsPageRoute,
});

function ClubsPageRoute() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  return (
    <Shell frame={frame} public>
      <ClubsDirectory data={data} />
    </Shell>
  );
}

function hrefWith(overrides) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(overrides)) {
    if (!value || value === 'all') continue;
    if (key === 'sort' && value === 'members') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${ROUTES.clubs}?${query}` : ROUTES.clubs;
}

function ClubsDirectory({ data }) {
  const { q, category, organizationType, sort, state, isViewer, hasProfile, needsProfileSetup, directoryUnavailable, canCreate, hasFilters, items, totalCount, counts } = data;

  const headerAction = isViewer ? (
    <div className="flex flex-wrap gap-2">
      <LinkButton href={ROUTES.clubRequest} icon="plus" variant="secondary">Request a club</LinkButton>
      {canCreate ? <LinkButton href={ROUTES.clubNew} icon="plus" tone="accent">Create with admin</LinkButton> : null}
    </div>
  ) : null;

  return (
    <div className="campus-experience campus-experience--clubs flex flex-col gap-4">
      <PageHeader
        title="Clubs"
        eyebrow="Campus life"
        description="Find collegiate teams, department associations, professional chapters and student organizations. Source, verification and administrator states are shown explicitly."
        action={headerAction}
      />

      <FilterDisclosure active={hasFilters} label="Filters">
        <section aria-label="Club discovery filters" className="card flex flex-col gap-3 p-3">
          <nav className="flex flex-wrap gap-1.5" aria-label="Club categories">
            <a href={hrefWith({ q, category: null, type: organizationType, state, sort })} className="chip" data-active={!category}>
              <Icon name="star" size={12} />All clubs<span className="text-muted-soft">{counts.total}</span>
            </a>
            {CLUB_CATEGORIES.map((entry) => (
              <a key={entry.value} href={hrefWith({ q, category: entry.value, type: organizationType, state, sort })} className="chip" data-active={category === entry.value}>
                <Icon name={entry.icon} size={12} />{entry.label}
                {counts.counts[entry.value] ? <span className="text-muted-soft">{counts.counts[entry.value]}</span> : null}
              </a>
            ))}
          </nav>

          <form method="get" action={ROUTES.clubs} className="grid items-end gap-2 border-t border-line pt-3 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,1fr)_repeat(3,auto)_auto]">
            {category ? <input type="hidden" name="category" value={category} /> : null}
            <label className="flex min-w-0 flex-col gap-1.5 sm:col-span-2 xl:col-span-1">
              <span className="field-label">Search names, aliases or interests</span>
              <span className="relative">
                <Icon name="search" size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-soft" />
                <input name="q" defaultValue={q || ''} maxLength={60} placeholder="GDSC, robotics, IEEE…" className="control control-input h-9 w-full pl-8" />
              </span>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="field-label">Organization type</span>
              <select name="type" defaultValue={organizationType || ''} className="control control-select h-9 w-full py-0 xl:w-48">
                <option value="">All organization types</option>
                {CLUB_ORGANIZATION_TYPES.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="field-label">Directory state</span>
              <select name="state" defaultValue={state} className="control control-select h-9 w-full py-0 xl:w-48">
                {GUEST_STATES.concat(isViewer ? CLUB_DIRECTORY_STATES.filter((e) => !GUEST_STATES.includes(e)) : []).map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="field-label">Sort</span>
              <select name="sort" defaultValue={sort} className="control control-select h-9 w-full py-0 xl:w-44">
                {CLUB_SORTS.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" variant="secondary" icon="search">Apply</Button>
              {hasFilters ? <a href={ROUTES.clubs} className="text-2xs text-muted underline hover:text-ink">Clear</a> : null}
            </div>
          </form>
        </section>
      </FilterDisclosure>

      {!isViewer && hasProfile ? (
        <Notice tone="info" icon="user">
          Finish setting up your Campus+ account to join clubs.{' '}
          <a href={ROUTES.onboarding} className="font-semibold underline">Complete your profile</a>
        </Notice>
      ) : null}

      {directoryUnavailable ? <Notice tone="warning" icon="flag">Clubs could not be loaded right now. Try again in a moment.</Notice> : null}

      <SectionHeader
        title={category ? `${category} clubs` : q ? `Clubs matching “${q}”` : 'Club directory'}
        description={`${items.length} organization${items.length === 1 ? '' : 's'} in this view${state !== 'all' ? ` · ${totalCount} before the directory-state filter` : ''}.`}
      />

      {!directoryUnavailable && !items.length ? (
        <EmptyState
          icon="star"
          title={hasFilters ? 'No clubs match that view' : 'No clubs yet'}
          description={hasFilters ? 'Try another category, organization type or directory state.' : 'Club pages appear here after the catalogue is imported or a request is approved.'}
          action={isViewer ? <LinkButton href={ROUTES.clubRequest} size="sm" tone="accent" icon="plus">Request a club</LinkButton> : null}
        />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((club) => (
          <div key={club.id} className="flex flex-col gap-1.5">
            {isViewer ? <SpaceGallery postId={club.id} coverOnly /> : null}
            <ClubCard club={club} viewer={isViewer} />
            {club.slug ? (
              <div className="flex justify-end px-1">
                <ShareButton path={ROUTES.club(club.slug)} label="Copy club link" size="sm" variant="ghost" title={club.name} />
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <p className="text-center text-2xs leading-relaxed text-muted">
        “Source checked” means the cited source lists the organization; it is not an endorsement of this page. Unassigned clubs cannot accept join requests.
      </p>
    </div>
  );
}
