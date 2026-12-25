import { createFileRoute } from '@tanstack/react-router';
import { getCurrentUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { listEventSubmissions, listMyEventSubmissions } from '@/lib/data/campus';
import { listPublishedEvents } from '@/lib/data/public-cache';
import { listPublicClubOptions, mapPublicClubSlugs } from '@/lib/data/public';
import { EVENT_CATEGORIES, ROUTES, PAGE_SIZE } from '@/lib/constants';
import { publicMetadata } from '@/lib/seo';
import { publicHead } from '@/src/compat/head';
import { shellLoader, Shell } from '@/src/shell';
import { PageHeader, EmptyState, Notice, LinkButton, Card, Badge } from '@/components/ui';
import { ContentCard } from '@/components/content/ContentCard';
import { EventCalendar } from '@/components/campus/EventCalendar';
import { EventGallery } from '@/components/campus/EventGallery';
import { EventReviewActions, EventWithdrawAction } from '@/components/campus/EventSubmissionActions';
import { categoryLabel, monthGrid, parseMonthParam } from '@/components/campus/eventMeta';
import { formatDate, formatTime } from '@/lib/utils';

/**
 * The campus activity calendar — ONE page for guests and students (port of
 * `app/(shell)/(public)/campus/events/page.js`). The published-event list is a
 * shared anonymous read; staff review queues and personal submissions are
 * fetched separately with the session client, only when a real profile exists.
 * `mapPublicClubSlugs()` returns a Map, so the loader flattens it to a plain
 * object for serialisation. Search params come from `ctx.location.search`.
 */

export const Route = createFileRoute('/campus/events/')({
  loader: shellLoader({
    data: async ({ search }) => {
      const user = await getCurrentUser();
      const viewer = user?.profile ? user : null;
      const supabase = viewer ? await getServerClient() : null;
      const actor = viewer ? toActor(viewer) : null;

      const view = search.view === 'calendar' ? 'calendar' : 'agenda';
      const past = search.when === 'past';
      const offset = Math.max(0, Number.parseInt(String(search.offset || '0'), 10) || 0);
      const club = typeof search.club === 'string' && search.club ? search.club : '';
      const category = EVENT_CATEGORIES.some((option) => option.value === search.category) ? search.category : '';
      const source = search.source === 'official' || search.source === 'community' ? search.source : '';
      const day = /^\d{4}-\d{2}-\d{2}$/.test(String(search.day || '')) ? search.day : '';
      const { year, month } = parseMonthParam(search.month);
      const today = new Date().toISOString().slice(0, 10);

      const canSubmit = viewer ? can(actor, 'submit_events') : false;
      const canReview = Boolean(viewer?.roles?.includes('super_admin'));
      const current = { view, month: String(search.month || ''), when: past ? 'past' : 'upcoming', club, category, source };

      const clubOptionsQuery =
        viewer && supabase
          ? supabase.from('communities').select('id, name').eq('status', 'published').eq('kind', 'club').order('name', { ascending: true }).limit(100)
          : Promise.resolve(null);

      const eventsQuery =
        view === 'calendar'
          ? (() => {
              const grid = monthGrid(year, month);
              return listPublishedEvents({
                limit: 200, from: grid[0], to: grid[grid.length - 1],
                clubId: club || null, category: category || null, source: source || null,
              });
            })()
          : day
            ? listPublishedEvents({ limit: 60, from: day, to: day, clubId: club || null, category: category || null, source: source || null })
            : listPublishedEvents({
                limit: PAGE_SIZE.default, offset, upcoming: !past,
                clubId: club || null, category: category || null, source: source || null,
              });

      const [clubOptions, publicClubsMap, guestClubs, result, submissions, mine] = await Promise.all([
        clubOptionsQuery,
        mapPublicClubSlugs(),
        viewer ? Promise.resolve(null) : listPublicClubOptions(),
        eventsQuery,
        canReview && supabase ? listEventSubmissions(supabase) : Promise.resolve({ items: [], unavailable: false }),
        canSubmit && !canReview && supabase ? listMyEventSubmissions(supabase, viewer.profile.id) : Promise.resolve({ items: [], unavailable: false }),
      ]);

      return {
        ...current,
        offset,
        day,
        year,
        month: String(search.month || ''),
        today,
        isViewer: Boolean(viewer),
        canSubmit,
        canReview,
        clubs: viewer ? (clubOptions?.data || []) : guestClubs.items,
        clubsById: Object.fromEntries(publicClubsMap.entries()),
        items: result.items,
        unavailable: Boolean(result.unavailable),
        submissions: submissions.items || [],
        mine: mine.items || [],
      };
    },
  }),
  head: ({ location }) => {
    const hasQuery = location?.searchStr ? location.searchStr.length > 1 : false;
    return publicHead(
      publicMetadata({
        title: 'PCCOE Events & Campus Activities',
        description: 'Discover upcoming events, workshops, competitions and campus activities at PCCOE.',
        canonical: '/campus/events',
        index: !hasQuery,
      }),
    );
  },
  component: EventsPageRoute,
});

function EventsPageRoute() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  return (
    <Shell frame={frame} public>
      <EventsPage data={data} />
    </Shell>
  );
}

function agendaQuery(current, overrides) {
  const query = new URLSearchParams({
    view: 'agenda', when: current.when, club: current.club, category: current.category, source: current.source, day: current.day, ...overrides,
  });
  for (const [key, value] of [...query.entries()]) {
    if (!value || (key === 'when' && value === 'upcoming')) query.delete(key);
  }
  return `/campus/events?${query.toString()}`;
}

function FilterBar({ current, clubs }) {
  const activeCount = [current.club, current.category, current.source].filter(Boolean).length;
  return (
    <details className="event-filters">
      <summary className="event-filters__summary">Filters {activeCount ? <span className="event-filters__count">{activeCount} active</span> : null}</summary>
      <form method="get" action="/campus/events" className="card flex flex-col gap-3 p-3" aria-label="Filter events">
        <input type="hidden" name="view" value={current.view} />
        {current.view === 'calendar' ? <input type="hidden" name="month" value={current.month} /> : null}
        {current.view === 'agenda' && current.when === 'past' ? <input type="hidden" name="when" value="past" /> : null}
        <div className="event-filter-grid">
          <label className="flex flex-col gap-1 text-2xs font-semibold text-muted">
            Club / organizer
            <select name="club" defaultValue={current.club} className="control control-select">
              <option value="">All clubs</option>
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>{club.name}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-2xs font-semibold text-muted">
            Category
            <select name="category" defaultValue={current.category} className="control control-select">
              <option value="">All categories</option>
              {EVENT_CATEGORIES.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-2xs font-semibold text-muted">
            Published by
            <select name="source" defaultValue={current.source} className="control control-select">
              <option value="">Official + student</option>
              <option value="official">Official only</option>
              <option value="community">Student-organized only</option>
            </select>
          </label>
          <div className="event-filter-actions">
            <button type="submit" className="btn btn-secondary btn-sm">Apply</button>
            <LinkButton href={`/campus/events?view=${current.view}`} size="sm" variant="ghost">Clear</LinkButton>
          </div>
        </div>
      </form>
    </details>
  );
}

function EventsPage({ data }) {
  const {
    view, when, offset, club, category, source, day, year, month, today,
    isViewer, canSubmit, canReview, clubs, clubsById, items, unavailable, submissions, mine,
  } = data;
  const current = { view, month, when, club, category, source, day };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Events"
        description="The campus activity calendar — official events and reviewed student-organized events. Browsing is open to everyone; registration requires a Campus+ account."
        back={{ href: isViewer ? ROUTES.campus : ROUTES.clubs, label: isViewer ? 'Campus' : 'Clubs' }}
      />

      <Card className="event-view-controls flex flex-wrap items-center gap-1 p-2">
        <LinkButton href={agendaQuery(current, { view: 'agenda', day: '' })} size="sm" variant={view === 'agenda' ? 'secondary' : 'ghost'}>Agenda</LinkButton>
        <LinkButton href={`/campus/events?view=calendar${club ? `&club=${club}` : ''}${category ? `&category=${category}` : ''}${source ? `&source=${source}` : ''}`} size="sm" variant={view === 'calendar' ? 'secondary' : 'ghost'}>Calendar</LinkButton>
        {view === 'agenda' ? (
          <>
            <span className="rule mx-1 h-5 w-px" aria-hidden="true" />
            <LinkButton href={agendaQuery(current, { when: 'upcoming', offset: '0', day: '' })} size="sm" variant={when === 'past' ? 'ghost' : 'secondary'}>Upcoming</LinkButton>
            <LinkButton href={agendaQuery(current, { when: 'past', offset: '0', day: '' })} size="sm" variant={when === 'past' ? 'secondary' : 'ghost'}>Past</LinkButton>
            {day ? (
              <span className="ml-auto flex items-center gap-2">
                <Badge tone="accent">{formatDate(day)}</Badge>
                <LinkButton href={agendaQuery(current, { day: '' })} size="sm" variant="ghost">Clear day</LinkButton>
              </span>
            ) : null}
          </>
        ) : null}
      </Card>

      <FilterBar current={{ ...current, month }} clubs={clubs} />

      {unavailable ? <Notice tone="warning" icon="flag">Events could not be loaded right now.</Notice> : null}

      {isViewer && canReview && submissions.length ? (
        <section aria-label="Events awaiting review" className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Awaiting review <Badge>{submissions.length}</Badge></h2>
          <p className="text-2xs text-muted">Only Super Admins can review student submissions. Publishing keeps them labelled student-organized — never official.</p>
          {submissions.map((event) => (
            <ContentCard
              key={event.id}
              title={event.title}
              description={event.description}
              icon="calendar"
              badges={[{ label: formatDate(event.starts_on), tone: 'accent' }, { label: 'Awaiting review', tone: 'warning' }]}
              meta={[event.location, categoryLabel(event.category)]}
              footer={
                <span className="mt-2 flex flex-wrap items-center gap-2">
                  <LinkButton href={ROUTES.event(event.id)} size="sm" variant="ghost">Review</LinkButton>
                  <EventReviewActions eventId={event.id} />
                </span>
              }
            />
          ))}
        </section>
      ) : null}

      {isViewer && mine.length ? (
        <section aria-label="My submitted events" className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">My submissions</h2>
          {mine.map((event) => (
            <Card key={event.id} className="flex flex-wrap items-center gap-2 p-3">
              <LinkButton href={ROUTES.event(event.id)} size="sm" variant="ghost">{event.title}</LinkButton>
              <Badge tone="warning">In review</Badge>
              <span className="ml-auto"><EventWithdrawAction eventId={event.id} /></span>
            </Card>
          ))}
        </section>
      ) : null}

      {view === 'calendar' ? (
        <EventCalendar year={year} month={month} events={items} today={today} query={{ club, category, source }} />
      ) : (
        <>
          {!unavailable && !items.length ? (
            <EmptyState
              icon="calendar"
              title={when === 'past' ? 'No past events' : day ? 'Nothing on this day' : 'No upcoming events'}
              description="Events published by clubs and the campus appear here."
            />
          ) : null}

          <section aria-label="Events" className="event-list flex flex-col gap-3">
            {items.map((event) => {
              const linkedClub = event.club_id ? clubsById[event.club_id] : null;
              return (
                <div key={event.id}>
                  {isViewer ? <EventGallery postId={event.id} coverOnly /> : null}
                  <ContentCard
                    href={ROUTES.event(event.id)}
                    title={event.title}
                    description={event.description}
                    icon="calendar"
                    official={event.is_official}
                    community={!event.is_official}
                    badges={[
                      { label: formatDate(event.starts_on), tone: 'accent' },
                      ...(event.start_time ? [{ label: formatTime(event.start_time) }] : []),
                      ...(categoryLabel(event.category) ? [{ label: categoryLabel(event.category) }] : []),
                    ]}
                    meta={[event.location, event.organizer]}
                    footer={linkedClub ? (
                      <a href={ROUTES.club(linkedClub.slug)} className="text-2xs text-muted underline underline-offset-2 hover:text-ink">
                        Hosted by {linkedClub.name}
                      </a>
                    ) : null}
                  />
                </div>
              );
            })}
          </section>

          {!day && items.length === PAGE_SIZE.default ? (
            <div className="flex justify-end">
              <LinkButton href={agendaQuery(current, { offset: String(offset + PAGE_SIZE.default) })} size="sm" variant="secondary">More events</LinkButton>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
