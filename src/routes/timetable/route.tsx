import { createFileRoute, Outlet } from '@tanstack/react-router';
import Link from 'next/link';
import '@/app/styles/timetable.css';
import '@/app/styles/lumen.css';
import '@/app/styles/aurora.css';
import '@/app/styles/liquid-glass.css';
import { BrandLockup } from '@/components/brand/Brand';
import { getTimetableSourceForDate } from '@/lib/timetable/meta';
import { ROUTES } from '@/lib/constants';

/**
 * Public chrome for the timetable pages (port of `app/timetable/layout.js`).
 *
 * These routes are deliberately OUTSIDE the authenticated app shell: a
 * first-year student with a shared link and no account must be able to open
 * their division's timetable in a fresh tab. The frame is the same public
 * pattern as /legal — Campus+ wordmark, a way back into the app, and an
 * honest source footer.
 */
export const Route = createFileRoute('/timetable')({
  component: TimetableLayout,
});

function TimetableLayout() {
  // Which week this is printed as — the special sheet gets its own name in
  // the source line while it is in effect; the master does otherwise.
  const source = getTimetableSourceForDate(new Date());

  return (
    <div className="tt-shell mx-auto w-full max-w-[96rem] px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <BrandLockup href="/" size="lg" className="w-fit" />
        <a
          href={ROUTES.home}
          className="inline-flex min-h-10 items-center rounded-[var(--radius-md)] border border-line px-3.5 text-[0.8125rem] font-semibold text-ink transition-colors hover:border-line-strong"
        >
          Open Campus+
        </a>
      </div>

      <nav aria-label="Timetable navigation" className="mt-8 flex flex-wrap gap-3 text-sm font-semibold">
        <Link href={ROUTES.timetable} className="rounded-[var(--radius-md)] border border-line px-4 py-2 text-ink hover:border-line-strong">Timetable</Link>
        <Link href="/timetable/sa" className="rounded-[var(--radius-md)] border border-line px-4 py-2 text-ink hover:border-line-strong">SA Timetable</Link>
      </nav>

      <Outlet />

      <footer className="mt-14 border-t border-line pt-6">
        <p className="max-w-[75ch] text-[0.8125rem] leading-relaxed text-muted">
          Class timetable source: {source.title} — {source.department}, Academic Year{' '}
          {source.academicYear}, {source.semester} ({source.fileTitle}). Subject
          codes, batch splits, faculty initials and room numbers are reproduced as printed; where the timetable
          changes, official department notices prevail over this page.{' '}
          {source.fileTitle === 'Timetable w.e.f 1st December 2026.pdf' ? <a href="/timetable/sources/master-2026-12-01.pdf" className="font-semibold text-ink underline underline-offset-2">View the original PDF</a> : null}
        </p>
        <p className="mt-2 max-w-[75ch] text-[0.8125rem] leading-relaxed text-muted">
          Campus+ is an independent student project, not an official PCCOE service.{' '}
          <a href={ROUTES.legal} className="font-semibold text-ink underline underline-offset-2">
            Legal &amp; Institutional Independence
          </a>
        </p>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[0.8125rem]">
          <a href={ROUTES.timetable} className="font-medium text-muted underline hover:text-ink">
            All divisions
          </a>
          <a href={ROUTES.rules} className="font-medium text-muted underline hover:text-ink">
            Community rules
          </a>
        </p>
      </footer>
    </div>
  );
}
