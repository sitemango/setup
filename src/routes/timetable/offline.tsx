import { createFileRoute } from '@tanstack/react-router';
import { PLATFORM } from '@/lib/constants';
import TimetableOfflineShell from '@/components/timetable/TimetableOfflineShell';
import { publicHead } from '@/src/compat/head';

/**
 * `/timetable/offline` — the app shell the service worker precaches. Port of
 * `app/timetable/offline/page.js`. A real route rendering the same view the
 * online page uses; nothing reads the network or a session (content comes from
 * IndexedDB). Noindex.
 */
export const Route = createFileRoute('/timetable/offline')({
  head: () =>
    publicHead({
      title: 'Saved timetable',
      description: `The offline copy of your saved Campus+ class timetable for ${PLATFORM.collegeName}.`,
      robots: { index: false, follow: false },
    }),
  component: () => (
    <main className="mt-6">
      <TimetableOfflineShell />
    </main>
  ),
});
