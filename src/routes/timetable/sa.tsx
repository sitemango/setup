import { createFileRoute } from '@tanstack/react-router';
import SaSchedule from '@/components/timetable/SaSchedule';
import { SA_NOTICE } from '@/lib/timetable/sa-2026-27-sem1';
import { publicMetadata } from '@/lib/seo';
import { publicHead } from '@/src/compat/head';

/**
 * FY Summative Assessment timetable (port of `app/timetable/sa/page.js`).
 * Static supplied-schedule page: the header + the `SaSchedule` table. Wrapped
 * by the shared timetable layout (route.tsx).
 */
export const Route = createFileRoute('/timetable/sa')({
  head: () =>
    publicHead(
      publicMetadata({
        title: 'FY Summative Assessment Timetable',
        description: 'First-year B.Tech summative assessment schedule, semester I, academic year 2026–27.',
        canonical: '/timetable/sa',
      }),
    ),
  component: SaPage,
});

function SaPage() {
  return (
    <main className="mt-10">
      <header className="max-w-3xl">
        <p className="t-label">Supplied notice · 2 December 2026 · {SA_NOTICE.referenceNumber}</p>
        <h1 className="t-display mt-2">Summative Assessment Schedule</h1>
        <p className="t-secondary mt-3 leading-relaxed">
          {SA_NOTICE.college} ({SA_NOTICE.collegeCode})
          <br />
          {SA_NOTICE.location}
        </p>
        <p className="mt-3 font-semibold">F.Y. B.Tech · Semester I · Academic year {SA_NOTICE.academicYear}</p>
        <p className="t-secondary mt-3 leading-relaxed">Morning session · 29 December 2026 to 6 January 2027 · Times in India Standard Time (IST).</p>
        <p className="t-secondary mt-3 leading-relaxed">Based on the supplied schedule. Check your registered course codes and the official college notice for any changes.</p>
      </header>
      <SaSchedule />
    </main>
  );
}
