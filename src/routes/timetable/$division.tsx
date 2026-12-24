import { createFileRoute, notFound } from '@tanstack/react-router';
import { ROUTES } from '@/lib/constants';
import { adjacentDivisions, getDivisionTimetable } from '@/lib/timetable';
import { getCampusTime, normalizeTimetableDay } from '@/lib/timetable/clock';
import { resolveAutoDay } from '@/lib/timetable/auto-day';
import { divisionTimetableHref } from '@/lib/timetable/meta';
import { batchShortName, describeBatch } from '@/lib/timetable/batch';
import { publicMetadata } from '@/lib/seo';
import { publicHead } from '@/src/compat/head';
import TimetableLive from '@/components/timetable/TimetableLive';
import { TimetableInstallCard, TimetableInstallSheet, TimetableOfflinePill } from '@/components/timetable/TimetableOfflineUi';
import { TimetableOfflineProvider } from '@/components/timetable/TimetableOfflineProvider';
import { FlaggedNotice, WeekTable } from '@/components/timetable/TimetableViews';
import { Icon } from '@/components/ui/icons';
import { Notice } from '@/components/ui/surfaces';

/**
 * One division's public timetable, e.g. /timetable/o.
 *
 * Public by design: no session work happens here, so the page works signed
 * out, in a fresh tab, on refresh and from a shared link. Uppercase params
 * (/timetable/O) resolve to the same division; anything that is not a single
 * A–R letter is a real 404.
 *
 * The server resolves the day the schedule is on in Asia/Kolkata — today until
 * its last lecture ends, then the next day with classes — and hands the client
 * that instant plus the resolution, so the first paint already shows the right
 * weekday and clock. Everything after that happens in TimetableLive.
 *
 * (Port of `app/timetable/[division]/page.js`. The per-request date resolution
 * lives in the loader; loader data is read with `Route.useLoaderData()`, search
 * params from `ctx.location.search`, and the live week snapshot is derived at
 * render time from the same resolved days.)
 */

export const Route = createFileRoute('/timetable/$division')({
  // `dynamicParams = false`: only A–R resolve; anything else is a 404.
  beforeLoad: ({ params }) => {
    if (!getDivisionTimetable(params.division)) throw notFound();
  },
  loader: ({ params, location }) => {
    const division = params.division;
    const timetable = getDivisionTimetable(division);
    if (!timetable) throw notFound();

    const search = (location?.search ?? {}) as Record<string, unknown>;
    const requestedDay = normalizeTimetableDay(search.day);

    const now = new Date();
    const campus = getCampusTime(now);
    const auto = resolveAutoDay({
      days: timetable.days,
      weekday: campus.weekday,
      nowMinutes: campus.minutesOfDay,
    });
    const initialDay = requestedDay ?? auto.day;
    const initialPinned = Boolean(requestedDay && requestedDay !== auto.day);

    const { previous, next } = adjacentDivisions(timetable.division);
    const batch = describeBatch(timetable.division);

    // Round-trip through JSON so the week grid / live snapshot are plain,
    // dedup-free data that the router's loader serialisation passes through
    // intact (the nested day/event objects otherwise arrive mangled).
    return JSON.parse(
      JSON.stringify({
        timetable,
        initialDay,
        initialPinned,
        initialNow: now.toISOString(),
        previous,
        next,
        batch,
      }),
    );
  },
  head: ({ params }) => {
    const timetable = getDivisionTimetable(params.division);
    if (!timetable) return {};
    const batch = describeBatch(timetable.division);
    const programme = timetable.friendly ? `${timetable.label} (${timetable.friendly})` : timetable.label;
    const sourceLabel = timetable.specialWeek ? 'the special one-week timetable' : 'the master timetable';
    const meta = {
      ...publicMetadata({
        title: `PCCOE Division ${timetable.division} timetable — ${programme}`,
        canonical: divisionTimetableHref(timetable.division),
        imageAlt: `Division ${timetable.division} timetable on Campus+`,
        description: `Monday–Friday class timetable for first-year Division ${timetable.division} (${programme}) with the live class for Asia/Kolkata time. Lectures, batch practicals, faculty and rooms as printed in ${sourceLabel}. Save it to read with no signal, or add it to your Home Screen.`,
      }),
    };
    const head = publicHead(meta);
    if (batch?.manifestUrl) head.links = [...(head.links || []), { rel: 'manifest', href: batch.manifestUrl }];
    if (batch) {
      head.meta = [
        ...(head.meta || []),
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: batchShortName(batch.division) },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
      ];
    }
    return head;
  },
  component: DivisionTimetable,
});

type DivisionData = {
  timetable: ReturnType<typeof getDivisionTimetable>;
  initialDay: string;
  initialPinned: boolean;
  initialNow: string;
  previous: string | null;
  next: string | null;
  batch: ReturnType<typeof describeBatch> | null | undefined;
};

function DivisionTimetable() {
  const { timetable, initialDay, initialPinned, initialNow, previous, next, batch } = Route.useLoaderData() as DivisionData;
  // Derived at render time (as in the original) so the week grid and the live
  // snapshot share the server-resolved days without a second serialisation hop.
  const liveDays = timetable.days.map(({ day, events, freeRanges }) => ({ day, events, freeRanges }));

  return (
    <main className="mt-10 campus-experience campus-experience--timetable-detail">
      <nav aria-label="Breadcrumb" className="text-[0.8125rem]">
        <a href={ROUTES.timetable} className="inline-flex items-center gap-1.5 font-medium text-muted hover:text-ink">
          <Icon name="chevronLeft" size={14} aria-hidden="true" />
          All divisions
        </a>
      </nav>

      <TimetableOfflineProvider division={timetable.division}>
        {timetable.specialWeek ? (
          <Notice tone="warning" icon="calendar" className="mt-6 max-w-3xl">
            <p className="font-semibold">Special timetable week — {timetable.weekLabel}</p>
            <p className="mt-1">
              This page shows the published special timetable for these dates, not the master timetable.
              Tuesday and Thursday are unchanged.
            </p>
          </Notice>
        ) : null}

        <TimetableLive
          division={timetable.division}
          label={timetable.label}
          friendly={timetable.friendly}
          days={liveDays}
          subjects={timetable.subjects}
          initialDay={initialDay}
          initialPinned={initialPinned}
          initialNow={initialNow}
          offlineSlot={batch ? <TimetableOfflinePill /> : null}
        >
          {timetable.flagged.length ? (
            <div className="mt-8">
              <FlaggedNotice flagged={timetable.flagged} />
            </div>
          ) : null}

          {batch ? <TimetableInstallCard /> : null}

          <details className="tt-week">
            <summary>See the full week at a glance</summary>
            <div className="tt-week__body">
              <WeekTable days={timetable.days} division={timetable.division} />
            </div>
          </details>
        </TimetableLive>

        {batch ? <TimetableInstallSheet /> : null}
      </TimetableOfflineProvider>

      <nav aria-label="Neighbouring divisions" className="mt-10 flex flex-wrap items-center justify-between gap-3">
        {previous ? (
          <a
            href={divisionTimetableHref(previous)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3.5 text-[0.8125rem] font-semibold text-ink transition-colors hover:border-line-strong"
          >
            <Icon name="chevronLeft" size={14} aria-hidden="true" />
            Division {previous}
          </a>
        ) : (
          <span />
        )}
        <a href={ROUTES.timetable} className="text-[0.8125rem] font-medium text-muted underline hover:text-ink">
          All divisions A–R
        </a>
        {next ? (
          <a
            href={divisionTimetableHref(next)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3.5 text-[0.8125rem] font-semibold text-ink transition-colors hover:border-line-strong"
          >
            Division {next}
            <Icon name="chevronRight" size={14} aria-hidden="true" />
          </a>
        ) : (
          <span />
        )}
      </nav>
    </main>
  );
}
