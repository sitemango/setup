import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { listLostFound } from '@/lib/data/campus';
import { ROUTES } from '@/lib/constants';
import { PageHeader, EmptyState, Notice, LinkButton, Card, Badge } from '@/components/ui';
import { FilterDisclosure } from '@/components/filters/FilterDisclosure';
import { ContentCard } from '@/components/content/ContentCard';
import { LostFoundGallery } from '@/components/campus/LostFoundGallery';
import { PostActionsRow } from '@/components/campus/PostActionsRow';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';
import { formatDate } from '@/lib/utils';

/** Lost & found (spec §31). Port of `app/(shell)/(app)/campus/lost-found/page.js`. */
export const Route = createFileRoute('/campus/lost-found/')({
  loader: shellLoader({
    gate: true,
    data: async ({ search }) => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const actor = toActor(user);
      const kind = ['lost', 'found'].includes(String(search.kind)) ? String(search.kind) : null;
      const showResolved = search.resolved === '1';
      const q = typeof search.q === 'string' ? search.q.trim().slice(0, 120) : '';
      const { items, unavailable } = await listLostFound(supabase, { kind, resolved: showResolved, q, limit: 30 });
      const creatorIds = [...new Set(items.map((item) => item.creator_id))];
      let creators: Record<string, unknown> = {};
      if (creatorIds.length) {
        const { data } = await supabase.from('public_profiles').select('id, username, display_name').in('id', creatorIds);
        creators = Object.fromEntries((data || []).map((person) => [person.id, person]));
      }
      return {
        items,
        unavailable,
        creators,
        meId: user.profile.id,
        kind,
        showResolved,
        q,
        canCreate: can(actor, 'create_lost_found'),
        canReport: can(actor, 'report_content'),
        canMessage: can(actor, 'send_messages'),
      };
    },
  }),
  head: () => publicHead({ title: 'Lost & found' }),
  component: LostFoundPage,
});

function LostFoundPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { items, unavailable, creators, meId, kind, showResolved, q, canCreate, canReport, canMessage } = data;
  const creatorMap = new Map(Object.entries(creators));
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Lost & found"
          description="Lost something on campus or found something that is not yours?"
          back={{ href: ROUTES.campus, label: 'Campus' }}
          action={canCreate ? <LinkButton href="/campus/lost-found/new" size="sm" icon="plus">Report an item</LinkButton> : null}
        />
        <FilterDisclosure active={Boolean(q || kind || showResolved)}>
          <Card className="flex flex-wrap items-center gap-1.5 p-3">
            <LinkButton href="/campus/lost-found" size="sm" variant={!kind && !showResolved ? 'secondary' : 'ghost'}>Everything</LinkButton>
            <LinkButton href="/campus/lost-found?kind=lost" size="sm" variant={kind === 'lost' ? 'secondary' : 'ghost'}>Lost</LinkButton>
            <LinkButton href="/campus/lost-found?kind=found" size="sm" variant={kind === 'found' ? 'secondary' : 'ghost'}>Found</LinkButton>
            <LinkButton href="/campus/lost-found?resolved=1" size="sm" variant={showResolved ? 'secondary' : 'ghost'}>Resolved</LinkButton>
          </Card>
          <form action="/campus/lost-found" className="flex flex-wrap gap-2" role="search">
            {kind ? <input type="hidden" name="kind" value={kind} /> : null}
            {showResolved ? <input type="hidden" name="resolved" value="1" /> : null}
            <label className="sr-only" htmlFor="lost-found-search">Search reports</label>
            <input id="lost-found-search" name="q" defaultValue={q} maxLength={120} className="control control-input min-w-0 flex-1" placeholder="Search reports" />
            <button type="submit" className="btn btn-secondary">Search</button>
          </form>
        </FilterDisclosure>
        {unavailable ? <Notice tone="warning" icon="flag">Lost &amp; found could not be loaded right now.</Notice> : null}
        {!unavailable && !items.length ? (
          <EmptyState
            icon="search"
            title={showResolved ? 'Nothing resolved yet' : 'No reports right now'}
            description="When someone loses or finds something, they post it here."
            action={canCreate ? <LinkButton href="/campus/lost-found/new" variant="primary" size="sm">Report an item</LinkButton> : null}
          />
        ) : null}
        <section aria-label="Items" className="flex flex-col gap-3">
          {items.map((item) => {
            const creator = creatorMap.get(item.creator_id);
            const isOwner = item.creator_id === meId;
            return (
              <ContentCard
                key={item.id}
                href={`/campus/lost-found/${item.id}`}
                media={<LostFoundGallery reportId={item.id} coverOnly />}
                title={item.title}
                description={item.description}
                icon={item.kind === 'lost' ? 'search' : 'check'}
                timestamp={item.created_at}
                badges={[
                  { label: item.kind === 'lost' ? 'Lost item' : 'Found item', tone: item.kind === 'lost' ? 'warning' : 'success' },
                  ...(item.resolved_at ? [{ label: 'Resolved', tone: 'accent' }] : []),
                ]}
                meta={[item.location, item.occurred_on ? formatDate(item.occurred_on) : null, creator ? `@${creator.username}` : null]}
                footer={
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    <PostActionsRow
                      creatorId={item.creator_id}
                      creatorUsername={creator?.username}
                      isOwner={isOwner}
                      canReport={canReport}
                      canMessage={canMessage}
                      reportType="lost_found"
                      reportRef={item.id}
                      canResolve={!item.resolved_at}
                    />
                  </span>
                }
              />
            );
          })}
        </section>
        {showResolved ? <Badge>Resolved items are kept for reference</Badge> : null}
      </div>
    </Shell>
  );
}
