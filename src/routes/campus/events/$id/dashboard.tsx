import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { UUID_REGEX } from '@/lib/constants';
import { Card, Notice, PageHeader } from '@/components/ui';
import { FilterDisclosure } from '@/components/filters/FilterDisclosure';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Event dashboard (organizer). Port of `app/(shell)/(app)/campus/events/[id]/dashboard/page.js`. */
const STATUSES = ['confirmed', 'pending_payment', 'expired', 'cancelled'];

export const Route = createFileRoute('/campus/events/$id/dashboard')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params, search }) => {
      await requireUser();
      const id = params.id;
      const db = await getServerClient();
      const [dashboard, edit, rsvps, referrals, checkin, payments, event, summary, settings] = await Promise.all([
        db.rpc('has_event_permission', { p_event: id, p_permission: 'view_dashboard' }),
        db.rpc('has_event_permission', { p_event: id, p_permission: 'edit_event' }),
        db.rpc('has_event_permission', { p_event: id, p_permission: 'view_rsvps' }),
        db.rpc('has_event_permission', { p_event: id, p_permission: 'manage_referrals' }),
        db.rpc('has_event_permission', { p_event: id, p_permission: 'manage_checkin' }),
        db.rpc('has_event_permission', { p_event: id, p_permission: 'view_payments' }),
        db.from('events').select('title').eq('id', id).maybeSingle(),
        db.rpc('event_ticket_summary', { p_event: id }),
        db.from('event_ticket_settings').select('capacity,registration_open').eq('event_id', id).maybeSingle(),
      ]);
      if (dashboard.error || !dashboard.data || event.error || !event.data) throw notFound();
      const filter = String(search.status || 'all');
      const selected = STATUSES.includes(filter) ? filter : 'all';
      const counts = Object.fromEntries((summary.data || []).map((row) => [row.status, Number(row.total)]));
      return {
        id,
        eventTitle: event.data.title,
        selected,
        counts,
        settings: settings.data,
        settingsError: Boolean(settings.error || summary.error),
        summaryError: Boolean(summary.error),
        canPayments: !payments.error && Boolean(payments.data),
        canCheckin: !checkin.error && Boolean(checkin.data),
        canEdit: !edit.error && Boolean(edit.data),
        canRsvps: !rsvps.error && Boolean(rsvps.data),
        canReferrals: !referrals.error && Boolean(referrals.data),
      };
    },
  }),
  head: () => publicHead({ title: 'Event dashboard' }),
  component: EventDashboardPage,
});

function EventDashboardPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { id, eventTitle, selected, counts, settings, settingsError, summaryError, canPayments, canCheckin, canEdit, canRsvps, canReferrals } = data;
  const count = (status: string) => counts[status] || 0;
  const active = count('confirmed') + count('pending_payment');
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Event dashboard" description={eventTitle} back={{ href: `/campus/events/${id}`, label: 'Event' }} />
        <Notice tone="neutral">Dashboard access alone does not grant access to participant information. Participant exports require both RSVP viewing and export permissions. Payment details require a separate grant. Ticket registrations are separate from RSVPs.</Notice>
        <Card className="flex flex-col gap-2 p-4">
          <h2 className="font-semibold">Ticket registration counts</h2>
          {settingsError ? (
            <p className="text-sm text-muted">Ticket capacity unavailable.</p>
          ) : settings ? (
            <p className="text-sm text-muted">{settings.registration_open ? 'Open' : 'Closed'} · {settings.capacity ? `${Math.max(0, settings.capacity - active)} of ${settings.capacity} places available` : 'No capacity limit'}</p>
          ) : (
            <p className="text-sm text-muted">Ticket registration is not configured.</p>
          )}
          <FilterDisclosure active={selected !== 'all'}>
            <form><label className="text-sm">Filter by status <select name="status" defaultValue={selected} className="control control-select"><option value="all">All</option>{STATUSES.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select></label> <button className="btn btn-secondary btn-sm" type="submit">Apply</button></form>
          </FilterDisclosure>
          {summaryError ? (
            <Notice tone="warning">Ticket counts could not be loaded.</Notice>
          ) : (
            <ul className="text-sm">{STATUSES.filter((status) => selected === 'all' || status === selected).map((status) => <li key={status}>{status.replaceAll('_', ' ')}: {count(status)}</li>)}</ul>
          )}
        </Card>
        <Card className="flex flex-col gap-2 p-4">
          {canPayments ? <a className="underline" href={`/campus/events/${id}/payments`}>View payments</a> : null}
          {canCheckin ? <a className="underline" href={`/campus/events/${id}/check-in`}>Check in tickets</a> : null}
          {canEdit ? <a className="underline" href={`/campus/events/${id}/edit`}>Edit event</a> : null}
          {canRsvps ? <a className="underline" href={`/campus/events/${id}/registrations`}>View RSVPs and participants</a> : null}
          {canReferrals ? <a className="underline" href={`/campus/events/${id}/referrals`}>Manage referral codes</a> : null}
          {!canEdit && !canRsvps && !canReferrals && !canCheckin && !canPayments ? <p className="text-sm text-muted">No additional event capabilities are assigned to you.</p> : null}
        </Card>
      </div>
    </Shell>
  );
}
