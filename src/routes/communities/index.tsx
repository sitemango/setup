import { createFileRoute, redirect } from '@tanstack/react-router';
import Link from 'next/link';
import { FilterDisclosure } from '@/components/filters/FilterDisclosure';
import { SpaceGallery } from '@/components/campus/SpaceGallery';
import { Badge, Button, Card, EmptyState, LinkButton, Notice, PageHeader, SectionHeader, TiltCard } from '@/components/ui';
import { ContentCard } from '@/components/content/ContentCard';
import { LinkifiedText } from '@/components/content/LinkifiedText';
import { countCommunitiesByKind, listCommunities } from '@/lib/data/campus';
import { can, toActor } from '@/lib/permissions/authorization';
import { ROUTES } from '@/lib/constants';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { publicHead } from '@/src/compat/head';
import { shellLoader, Shell } from '@/src/shell';

// Clubs are their own section now (/clubs). The hub keeps communities and
// study groups, which are the spaces students create themselves.
const TABS = [
  { key: 'all', label: 'All', kinds: ['community', 'study_group'] },
  { key: 'communities', label: 'Communities', kinds: ['community'] },
  { key: 'study_groups', label: 'Study groups', kinds: ['study_group'] },
];

/**
 * Communities hub (spec §26, §28, §33).
 *
 * Communities and study groups share one infrastructure: same table, same
 * membership rules, same chat, same moderation. Study groups are simply
 * communities with a subject. Clubs use the same tables but are presented in
 * their own /clubs section (staff-managed, with a discovery category).
 */
export const Route = createFileRoute('/communities/')({
  beforeLoad: ({ location }) => {
    const search = (location?.search ?? {}) as Record<string, unknown>;
    // Old links to the clubs tab belong to the dedicated section.
    if (search.tab === 'clubs') {
      const q = typeof search.q === 'string' && search.q.trim() ? `?q=${encodeURIComponent(search.q.trim())}` : '';
      throw redirect({ href: ROUTES.clubs + q });
    }
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params, search }) => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const actor = toActor(user);

      const tab = TABS.some((item) => item.key === search.tab) ? search.tab : 'all';
      const q = typeof search.q === 'string' && search.q.trim().length >= 2 ? search.q.trim() : null;
      const kinds = TABS.find((item) => item.key === tab)?.kinds || null;

      // The list and the three summary figures are independent, and the
      // figures come from one tallied read rather than three count queries.
      const [{ items, unavailable }, counts] = await Promise.all([
        listCommunities(supabase, { kind: kinds, q, limit: 30 }),
        countCommunitiesByKind(supabase),
      ]);
      const canCreate = can(actor, 'create_communities');

      const featured =
        !q && items.length > 1
          ? items.slice().sort((a, b) => (b.member_count || 0) - (a.member_count || 0))[0]
          : null;

      return { items, unavailable, counts, canCreate, featured, tab, q };
    },
  }),
  head: () => publicHead({ title: 'Communities' }),
  component: CommunitiesPage,
});

function CommunitiesPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;

  return (
    <Shell frame={frame}>
      <div className="campus-experience campus-experience--communities flex flex-col gap-4">
        <PageHeader
          title="Communities"
          description="Communities and study groups built by students. Looking for campus clubs? They have their own section."
          action={
            data.canCreate ? (
              <LinkButton href="/communities/new" size="sm" icon="plus">
                Create
              </LinkButton>
            ) : null
          }
        />

        <FilterDisclosure active={Boolean(data.q || data.tab !== 'all')}>
          <Card className="p-3">
            <nav aria-label="Community kinds" className="flex flex-wrap gap-1.5">
              {TABS.map((item) => (
                <Link
                  key={item.key}
                  href={item.key === 'all' ? ROUTES.communities : `${ROUTES.communities}?tab=${item.key}`}
                  aria-current={data.tab === item.key ? 'page' : undefined}
                  className="chip"
                  data-active={data.tab === item.key}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <p className="mt-2 text-2xs text-muted">
              {data.counts?.communities ?? 0} communities · {data.counts?.studyGroups ?? 0} study groups ·{' '}
              <Link href={ROUTES.clubs} className="underline hover:text-ink">
                {data.counts?.clubs ?? 0} clubs in the clubs section
              </Link>
            </p>
            <form method="get" action={ROUTES.communities} className="mt-2 flex items-end gap-2">
              <input type="hidden" name="tab" value={data.tab} />
              <label className="flex flex-1 flex-col gap-1.5">
                <span className="field-label">Search</span>
                <input name="q" defaultValue={data.q || ''} maxLength={60} placeholder="Search by name" className="control control-input h-9" />
              </label>
              <Button type="submit" size="sm" variant="secondary" icon="search">
                Search
              </Button>
            </form>
          </Card>
        </FilterDisclosure>

        {data.unavailable ? (
          <Notice tone="warning" icon="flag">
            Communities could not be loaded right now. Refresh to try again.
          </Notice>
        ) : null}

        {!data.unavailable && !data.items.length ? (
          <EmptyState
            icon="users"
            title={data.q ? 'Nothing matched that search' : 'No communities yet'}
            description={
              data.canCreate
                ? 'Start one for your branch, your batch, your club or a subject you are all struggling with.'
                : 'Communities will appear here once students create them.'
            }
            action={data.canCreate ? <LinkButton href="/communities/new" variant="primary" size="sm">Create a community</LinkButton> : null}
          />
        ) : null}

        {data.featured ? (
          <section aria-label="Most members" className="flex flex-col gap-2">
            <SectionHeader title="Biggest right now" description="The community with the most members on Campus+ today." />
            <TiltCard>
              <div className="glass glass-sheen card-glass flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="min-w-0">
                  <p className="t-label">{data.featured.kind === 'club' ? 'Club' : data.featured.kind === 'study_group' ? 'Study group' : 'Community'}</p>
                  <h3 className="t-section mt-1">{data.featured.name}</h3>
                  {data.featured.description ? (
                    <p className="user-text t-secondary mt-1.5 max-w-xl">
                      <LinkifiedText text={data.featured.description} />
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge tone="accent">{data.featured.member_count} members</Badge>
                    {data.featured.subject ? <Badge>{data.featured.subject}</Badge> : null}
                    {data.featured.is_official ? <Badge tone="info">Official</Badge> : null}
                  </div>
                </div>
                <LinkButton href={ROUTES.community(data.featured.slug)} variant="sheen" icon="arrowUpRight">
                  Open
                </LinkButton>
              </div>
            </TiltCard>
          </section>
        ) : null}

        <section aria-label="Communities" className="flex flex-col gap-3">
          {data.items.map((community) => (
            <div key={community.id}>
              <SpaceGallery postId={community.id} coverOnly />
              <ContentCard
                href={ROUTES.community(community.slug)}
                title={community.name}
                description={community.description}
                icon={community.kind === 'study_group' ? 'book' : community.kind === 'club' ? 'star' : 'users'}
                official={community.is_official}
                community={!community.is_official}
                badges={[
                  { label: community.kind === 'study_group' ? 'Study group' : community.kind === 'club' ? 'Club' : 'Community' },
                  ...(community.subject ? [{ label: community.subject }] : []),
                  ...(community.join_policy !== 'open' ? [{ label: 'Request to join', tone: 'warning' }] : []),
                ]}
                meta={[
                  `${community.member_count} member${community.member_count === 1 ? '' : 's'}`,
                  `${community.post_count} post${community.post_count === 1 ? '' : 's'}`,
                  community.visibility === 'campus' ? 'PCCOE only' : community.visibility,
                ]}
              />
            </div>
          ))}
        </section>
      </div>
    </Shell>
  );
}
