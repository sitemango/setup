import { createFileRoute, notFound } from '@tanstack/react-router';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { getEvent, getCommunityById } from '@/lib/data/campus';
import { getPublicEventById, getPublicClubIdentityById } from '@/lib/data/public';
import { UUID_REGEX, ROUTES } from '@/lib/constants';
import { eventMetadata, eventSchema, breadcrumbs, noindexMetadata } from '@/lib/seo';
import { publicHead } from '@/src/compat/head';
import { shellLoader, Shell } from '@/src/shell';
import JsonLd from '@/components/seo/JsonLd';
import { listPublishedEvents } from '@/lib/data/public-cache';
import { eventStartMs, upcomingRelatedEvents } from '@/lib/discovery/public';
import { eventCalendar } from '@/lib/discovery/calendar';
import Countdown from '@/components/discovery/Countdown';
import { ContentCard } from '@/components/content/ContentCard';
import { readIntent } from '@/lib/auth/return-to';
import { PageHeader, Badge, Notice, Card, StaffDot } from '@/components/ui';
import { IdentityLine } from '@/components/identity/IdentityLine';
import { testRazorpayConfig } from '@/lib/payments/razorpay';
import { TicketRegistration } from '@/components/events/TicketRegistration';
import { EventReviewActions, EventWithdrawAction } from '@/components/campus/EventSubmissionActions';
import { categoryLabel } from '@/components/campus/eventMeta';
import { MessageButton } from '@/components/social/MessageButton';
import { ReportDialog } from '@/components/social/ReportDialog';
import { ExternalLink } from '@/components/content/ExternalLink';
import { LinkifiedText } from '@/components/content/LinkifiedText';
import { GuestActionPrompt, IntentNotice } from '@/components/auth/GuestActionPrompt';
import { ShareButton } from '@/components/social/ShareButton';
import { EventGallery } from '@/components/campus/EventGallery';
import { formatDate, formatTime } from '@/lib/utils';

/**
 * Event detail at `/campus/events/<id>` (spec §30, public discovery). Port of
 * `app/(shell)/(public)/campus/events/[id]/page.js`.
 *
 * The base record comes from the cached anonymous projection pinned to
 * `status = 'published'` plus the `anon` column allow-list; a signed-in viewer
 * additionally reads the full row through their session. All permission flags
 * (RSVP/dashboard/referral/check-in/payments/edit/team), the ticket
 * registration read and the organizer profile are fetched only for a real
 * profile and flattened into the JSON-safe loader payload. Draft visibility
 * and missing records 404 from the loader; a guest read-failure stays a 200
 * "unavailable" state. Metadata uses only the anonymous published projection.
 */
export const Route = createFileRoute('/campus/events/$id/')({
  beforeLoad: ({ params }) => {
    // Exact UUID only: invalid identifiers get a real 404, not a read attempt.
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    data: async ({ params, search }) => {
      const { id } = params;
      const intent = readIntent(search as Record<string, unknown>);

      const [publicResult, user] = await Promise.all([getPublicEventById(id), getCurrentUser()]);
      const viewer = user?.profile ? user : null;
      const supabase = viewer ? await getServerClient() : null;
      const actor = viewer ? toActor(viewer) : null;
      const unavailableForGuest = Boolean(publicResult.unavailable) && !viewer;
      if (unavailableForGuest) return { unavailableForGuest: true };

      let event = publicResult.item;
      if (viewer && supabase) {
        const full = await getEvent(supabase, id);
        if (full) event = full;
      }
      if (!event) throw notFound();

      const isStaff = viewer ? can(actor, 'manage_events') || can(actor, 'moderate_all') : false;
      const isCreator = viewer ? event.created_by === viewer.profile.id : false;

      let canViewPayments = false;
      let canCheckIn = false;
      let canViewRsvps = false;
      let canManageReferrals = false;
      let canViewDashboard = false;
      let canEditEvent = false;
      let isEventTeam = false;
      if (viewer && supabase) {
        const [access, editAccess, teamAccess, dashboardAccess, referralAccess, checkinAccess, paymentsAccess] = await Promise.all([
          supabase.rpc('can_view_event_rsvps', { p_event: event.id }),
          supabase.rpc('has_event_permission', { p_event: event.id, p_permission: 'edit_event' }),
          supabase.rpc('is_event_team_member', { p_event: event.id }),
          supabase.rpc('has_event_permission', { p_event: event.id, p_permission: 'view_dashboard' }),
          supabase.rpc('has_event_permission', { p_event: event.id, p_permission: 'manage_referrals' }),
          supabase.rpc('has_event_permission', { p_event: event.id, p_permission: 'manage_checkin' }),
          supabase.rpc('has_event_permission', { p_event: event.id, p_permission: 'view_payments' }),
        ]);
        canViewPayments = !paymentsAccess?.error && paymentsAccess?.data === true;
        canCheckIn = !checkinAccess?.error && checkinAccess?.data === true;
        canViewRsvps = !access?.error && access?.data === true;
        canManageReferrals = !referralAccess?.error && referralAccess?.data === true;
        canViewDashboard = !dashboardAccess?.error && dashboardAccess?.data === true;
        canEditEvent = !editAccess?.error && editAccess?.data === true;
        isEventTeam = !teamAccess?.error && teamAccess?.data === true;
      }
      const draftGateFailed = event.status !== 'published' && !isStaff && !isCreator && !isEventTeam;
      if (draftGateFailed) throw notFound();

      let paymentEnabled = false;
      try { testRazorpayConfig(); paymentEnabled = true; } catch { /* not configured */ }
      const publicEvent = publicResult.item?.status === 'published' ? publicResult.item : null;

      const [ticketInfo, linkedClub, related] = await Promise.all([
        (async () => {
          if (!viewer || !supabase) return { ticketSettings: null, ticket: null, ticketUnavailable: false, organizerProfile: null };
          const [settingsResult, ticketResult, organizerResult] = await Promise.all([
            supabase.from('event_ticket_settings').select('registration_open,deadline,capacity,price_paise,external_price_paise,allow_external,custom_questions,form_layout').eq('event_id', event.id).maybeSingle(),
            supabase.from('ticket_registrations').select('id,status,expires_at,original_price_paise,discount_paise,final_price_paise,registration_answers,custom_answers').eq('event_id', event.id).eq('user_id', viewer.profile.id).in('status', ['confirmed', 'pending_payment', 'expired']).order('created_at', { ascending: false }).limit(1).maybeSingle(),
            event.organizer
              ? supabase.from('public_profiles').select('id, username, display_name, is_staff').eq('username', String(event.organizer).replace(/^@/, '').toLowerCase()).maybeSingle()
              : Promise.resolve({ data: null }),
          ]);
          return { ticketSettings: settingsResult.data, ticket: ticketResult.data, ticketUnavailable: Boolean(settingsResult.error || ticketResult.error), organizerProfile: organizerResult.data || null };
        })(),
        (async () => {
          if (!event.club_id) return null;
          const { item: publicClub } = await getPublicClubIdentityById(event.club_id);
          if (publicClub || !viewer || !supabase) return publicClub;
          const found = await getCommunityById(supabase, event.club_id);
          return found?.kind === 'club' ? found : null;
        })(),
        publicEvent ? listPublishedEvents({ limit: 100, upcoming: true }) : Promise.resolve({ items: [] }),
      ]);
      const { ticketSettings, ticket, ticketUnavailable, organizerProfile } = ticketInfo;
      const start = publicEvent ? eventStartMs(publicEvent) : null;
      const relatedEvents = upcomingRelatedEvents(related.items, id);

      return {
        id,
        intent,
        unavailableForGuest,
        event,
        linkedClub,
        relatedEvents,
        start,
        isPublished: Boolean(publicEvent),
        isViewer: Boolean(viewer),
        isStaff,
        isCreator,
        isEventTeam,
        isSuperAdmin: viewer ? Boolean(viewer.roles?.includes('super_admin')) : false,
        canManageReferrals,
        canCheckIn,
        canViewPayments,
        canViewDashboard,
        canEditEvent,
        canViewRsvps,
        canReport: viewer ? can(actor, 'report_content') : false,
        paymentEnabled,
        ticketSettings,
        ticket,
        ticketUnavailable,
        organizerProfile,
        profileId: viewer?.profile.id ?? null,
        profileUsername: viewer?.profile.username ?? null,
        accountType: viewer?.accountType ?? null,
      };
    },
  }),
  head: async ({ params }) => {
    const { id } = params;
    if (!UUID_REGEX.test(id)) return publicHead(noindexMetadata('Event not found'));
    const { item } = await getPublicEventById(id);
    if (!item || item.status !== 'published') return publicHead(noindexMetadata('Event'));
    const { item: club } = item.club_id ? await getPublicClubIdentityById(item.club_id) : { item: null };
    return publicHead(eventMetadata(item, club?.kind === 'club' && club?.visibility === 'public' && club?.status === 'published' ? club : null));
  },
  component: EventPageRoute,
});

function EventPageRoute() {
  const data = Route.useLoaderData();
  const body = data.unavailableForGuest ? (
    <div className="flex flex-col gap-3">
      <PageHeader title="Event temporarily unavailable" back={{ href: '/campus/events', label: 'Events' }} />
      <Notice tone="warning" icon="flag">This event could not be read right now. Please try again in a moment.</Notice>
    </div>
  ) : (
    <EventPage data={data} />
  );
  return (
    <Shell frame={data.frame} public>
      {body}
    </Shell>
  );
}

function EventPage({ data }) {
  const {
    id, intent, event, linkedClub, relatedEvents, start, isPublished, isViewer, isStaff,
    isCreator, isEventTeam, isSuperAdmin, canManageReferrals, canCheckIn, canViewPayments,
    canViewDashboard, canEditEvent, canViewRsvps, canReport, paymentEnabled, ticketSettings,
    ticket, ticketUnavailable, organizerProfile, profileId, profileUsername, accountType,
  } = data;
  const canonicalPath = ROUTES.event(id);

  return (
    <div className="flex flex-col gap-4">
      {isPublished ? (
        <>
          <JsonLd value={eventSchema(event as any, linkedClub?.visibility === 'public' && linkedClub?.status === 'published' ? linkedClub : null)} />
          <JsonLd value={breadcrumbs([['Campus+', '/'], ['Events', '/campus/events'], [(event as any).title, ROUTES.event(id)]])} />
        </>
      ) : null}
      {intent && isViewer && intent !== 'rsvp' ? <IntentNotice intent={intent} /> : null}

      <nav aria-label="Breadcrumb" className="text-2xs text-muted">
        <Link href="/" className="underline">Campus+</Link> / <Link href="/campus/events" className="underline">Events</Link> / <span aria-current="page">{event.title}</span>
      </nav>
      <PageHeader
        title={event.title}
        description={[formatDate(event.starts_on), event.start_time ? formatTime(event.start_time) : null, event.location].filter(Boolean).join(' · ')}
        back={{ href: '/campus/events', label: 'Events' }}
        action={<ShareButton path={canonicalPath} label="Share event" title={event.title} />}
      />

      {start !== null ? <Countdown startsAt={start} /> : null}
      {isPublished && eventCalendar(event as any) ? (
        <a href={`/api/public/event-calendar/${id}`} className="text-sm font-semibold underline" download>Add to calendar (.ics)</a>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {event.is_official ? <Badge tone="accent">Official</Badge> : <Badge>Student-organized</Badge>}
        {event.status === 'published' ? <Badge>Published</Badge> : null}
        {isViewer && event.status !== 'published' ? <Badge tone={event.status === 'draft' ? 'warning' : 'danger'}>{event.status === 'draft' ? 'In review' : event.status}</Badge> : null}
        {linkedClub ? (
          <a href={ROUTES.club((linkedClub as any).slug)} className="chip">Hosted by {(linkedClub as any).name}</a>
        ) : (
          (event as any).club_id ? <Badge>Club event</Badge> : null
        )}
        {categoryLabel((event as any).category) ? <Badge>{categoryLabel((event as any).category)}</Badge> : null}
      </div>

      {isViewer && (event as any).status === 'draft' && isSuperAdmin ? (
        <Card className="flex flex-col gap-2 p-4">
          <h2 className="text-sm font-semibold">Review this submission</h2>
          <p className="text-2xs text-muted">Only Super Admins can publish or decline submissions. Publishing keeps it labelled student-organized — never official.</p>
          <EventReviewActions eventId={event.id} />
        </Card>
      ) : null}

      {isViewer && (event as any).status === 'draft' && isCreator && !isSuperAdmin ? (
        <Card className="flex flex-col gap-2 p-4">
          <h2 className="text-sm font-semibold">Your submission is in review</h2>
          <p className="text-2xs text-muted">A Super Admin will publish or decline it. You can withdraw it any time before then.</p>
          <EventWithdrawAction eventId={event.id} />
        </Card>
      ) : null}

      <Card className="flex flex-col gap-3 p-4">
        {(event as any).description ? (
          <p className="user-text whitespace-pre-wrap text-[0.9375rem] leading-relaxed"><LinkifiedText text={(event as any).description} /></p>
        ) : null}
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted">
          <div className="flex gap-1"><dt>Starts</dt><dd>{[formatDate(event.starts_on), event.start_time ? formatTime(event.start_time) : null].filter(Boolean).join(' · ')}</dd></div>
          {(event as any).ends_on ? <div className="flex gap-1"><dt>Ends</dt><dd>{formatDate((event as any).ends_on)}</dd></div> : null}
          {(event as any).end_time ? <div className="flex gap-1"><dt>Until</dt><dd>{formatTime((event as any).end_time)}</dd></div> : null}
          {(event as any).location ? <div className="flex gap-1"><dt>Venue</dt><dd>{(event as any).location}</dd></div> : null}
          {(event as any).organizer ? <div className="flex gap-1"><dt>Organizer</dt><dd>{(event as any).organizer}</dd></div> : null}
          {(event as any).capacity ? <div className="flex gap-1"><dt>Capacity</dt><dd>{(event as any).capacity}</dd></div> : null}
        </dl>
        {(event as any).registration_info ? <p className="user-text text-[0.8125rem] text-muted"><LinkifiedText text={(event as any).registration_info} /></p> : null}
        {(event as any).registration_url ? (
          <p className="text-[0.8125rem]">
            Registration:{' '}
            <ExternalLink url={(event as any).registration_url} className="underline">{(event as any).registration_url}</ExternalLink>
          </p>
        ) : null}
      </Card>

      {canManageReferrals ? <a href={`/campus/events/${id}/referrals`} className="text-sm font-semibold underline">Manage referral codes</a> : null}
      {canCheckIn ? <a href={`/campus/events/${id}/check-in`} className="text-sm font-semibold underline">Check in tickets</a> : null}
      {canViewPayments ? <a href={`/campus/events/${id}/payments`} className="text-sm font-semibold underline">View payments</a> : null}
      {canViewDashboard ? <a href={`/campus/events/${id}/dashboard`} className="text-sm font-semibold underline">Event dashboard</a> : null}
      {canEditEvent ? <a href={`/campus/events/${id}/edit`} className="text-sm font-semibold underline">Edit event / team access</a> : null}
      {canViewRsvps ? <a href={`/campus/events/${id}/registrations`} className="text-sm font-semibold underline">Manage participants</a> : null}

      {ticketUnavailable ? (
        <Notice tone="warning">Ticket registration information is temporarily unavailable.</Notice>
      ) : isViewer && ticketSettings ? (
        <TicketRegistration
          eventId={id}
          eventTitle={event.title}
          paymentEnabled={paymentEnabled}
          settings={{ ...ticketSettings, registration_open: ticketSettings.registration_open && (event as any).status === 'published' }}
          ticket={ticket}
          accountType={accountType}
          profile={{ id: profileId, username: profileUsername } as any}
        />
      ) : null}
      {isViewer ? <EventGallery postId={id} manage={(event as any).status === 'draft'} username={profileUsername} /> : null}
      {!isViewer ? (
        <GuestActionPrompt title="Sign in to register" description="Sign in to check registration availability and eligibility for this event." next={canonicalPath} actionLabel="Sign in to continue" />
      ) : null}

      {(event as any).organizer ? (
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="text-sm font-semibold">Organizer</h2>
          {isViewer && organizerProfile ? (
            <>
              <IdentityLine
                username={organizerProfile.username}
                displayName={organizerProfile.display_name}
                isStaff={organizerProfile.is_staff}
                badge={organizerProfile.is_staff ? <StaffDot label="Campus+ staff" /> : null}
              />
              {organizerProfile.id !== profileId ? (
                <MessageButton profileId={organizerProfile.id} label="Message the organizer" />
              ) : (
                <p className="text-2xs text-muted">This is your event.</p>
              )}
            </>
          ) : (
            <p className="text-[0.8125rem]">{(event as any).organizer}</p>
          )}
        </Card>
      ) : null}

      {isPublished ? (
        <section className="flex flex-col gap-3" aria-label="Related events">
          <h2 className="text-sm font-semibold">Related events</h2>
          {(relatedEvents as any[]).length ? (
            (relatedEvents as any[]).map((item) => (
              <ContentCard
                key={item.id}
                href={ROUTES.event(item.id)}
                title={item.title}
                description={item.description}
                icon="calendar"
                badges={[{ label: formatDate(item.starts_on), tone: 'accent' }]}
                meta={[item.location]}
              />
            ))
          ) : (
            <p className="text-2xs text-muted">No other upcoming events are available right now.</p>
          )}
        </section>
      ) : null}
      <div className="flex items-center justify-between">
        <Link href="/campus/events" className="text-2xs text-muted underline hover:text-ink">All events</Link>
        {isViewer && canReport ? <ReportDialog targetType="event" targetRef={event.id} label="this event" /> : null}
      </div>

      <Notice tone="neutral" icon="shield">
        Only use the registration and payment options shown on Campus+. Never share your pass code publicly.
      </Notice>
    </div>
  );
}
