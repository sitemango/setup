import { createFileRoute, notFound } from '@tanstack/react-router';
import QRCode from 'qrcode';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { UUID_REGEX } from '@/lib/constants';
import { Notice, PageHeader } from '@/components/ui';
import { EventQr } from '@/components/media/EventQr';
import { EventPassPrinter } from '@/components/events/EventPassPrinter';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';
import './pass.css';

/** Your event pass (own confirmed registration only).
 *  Port of `app/(shell)/(app)/campus/events/[id]/passes/[ticket]/page.js`. */
export const Route = createFileRoute('/campus/events/$id/passes/$ticket')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id) || !UUID_REGEX.test(params.ticket)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const db = await getServerClient();
      const [registration, event] = await Promise.all([
        db.from('ticket_registrations').select('id,status').eq('id', params.ticket).eq('event_id', params.id).eq('user_id', user.profile.id).maybeSingle(),
        db.from('events').select('title,starts_on,start_time,location').eq('id', params.id).maybeSingle(),
      ]);
      if (registration.error || !registration.data || event.error || !event.data) throw notFound();
      if (registration.data.status !== 'confirmed') {
        return { id: params.id, status: registration.data.status, unavailable: true as const };
      }
      const result = await db.rpc('get_own_event_pass', { p_event: params.id, p_ticket: params.ticket });
      if (result.error || !result.data?.[0]) return { id: params.id, noPass: true as const };
      const pass = result.data[0];
      const qr = await QRCode.toDataURL(pass.credential, { errorCorrectionLevel: 'M', margin: 2, width: 300 });
      return {
        id: params.id,
        event: event.data,
        displayName: user.profile.display_name || user.profile.username,
        credential: pass.credential,
        checkedIn: Boolean(pass.checked_in_at),
        qr,
      };
    },
  }),
  head: () => publicHead({ title: 'Event pass', robots: { index: false, follow: false } }),
  component: EventPassPage,
});

function EventPassPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { id } = data;

  if ('status' in data) {
    return (
      <Shell frame={frame}>
        <div className="flex flex-col gap-4">
          <PageHeader title="Event pass" back={{ href: `/campus/events/${id}`, label: 'Event' }} />
          <Notice tone="warning">This registration is {data.status.replaceAll('_', ' ')}. A valid pass is only available for confirmed registrations.</Notice>
        </div>
      </Shell>
    );
  }
  if ('noPass' in data) {
    return (
      <Shell frame={frame}>
        <Notice tone="warning">Your pass is unavailable. Refresh and try again.</Notice>
      </Shell>
    );
  }
  const { event, displayName, credential, checkedIn, qr } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Your event pass" back={{ href: `/campus/events/${id}`, label: 'Event' }} />
        <EventPassPrinter>
          <article className="event-pass" aria-label="Event admission pass">
            <div className="event-pass__holographic" aria-hidden="true" />
            <svg className="event-pass__filter" aria-hidden="true"><filter id="event-pass-bump"><feTurbulence result="noise" numOctaves="3" baseFrequency="0.7" type="fractalNoise" /><feSpecularLighting in="noise" result="specular" lightingColor="rgb(255,255,252)" specularExponent="25" specularConstant="0.8" surfaceScale="0.15"><fePointLight z="210" y="100" x="100" /></feSpecularLighting><feComposite result="noise2" operator="in" in="specular" in2="SourceGraphic" /><feBlend mode="screen" in2="noise2" in="SourceGraphic" /></filter></svg>
            <div className="event-pass__notes" aria-hidden="true">♪ ♪ ♪ ♪</div>
            <div className="event-pass__header" aria-hidden="true">TICKET <span>✁</span></div>
            <div className="event-pass__main">
              <p className="event-pass__eyebrow">CAMPUS+ · ADMISSION PASS</p>
              <h2>{event.title}</h2>
              <p className="event-pass__status">{checkedIn ? 'CHECKED IN' : 'CONFIRMED'}</p>
              <dl>
                <div><dt>Attendee</dt><dd>{displayName}</dd></div>
                <div><dt>Date</dt><dd>{event.starts_on}{event.start_time ? ` · ${event.start_time.slice(0, 5)}` : ''}</dd></div>
                <div><dt>Venue</dt><dd>{event.location || 'See event details'}</dd></div>
              </dl>
              <p className="event-pass__fine">Show this pass to authorized event staff. Keep your code private.</p>
            </div>
            <div className="event-pass__stub"><span>SCAN FOR ENTRY</span><EventQr dataUrl={qr} /><p>Manual ticket code</p><code>{credential}</code></div>
          </article>
        </EventPassPrinter>
        <a className="underline text-sm" href={`/campus/events/${id}`}>Back to event</a>
      </div>
    </Shell>
  );
}
