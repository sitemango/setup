import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { listNoticeArchive } from '@/lib/data/campus';
import { ROUTES } from '@/lib/constants';
import { PageHeader } from '@/components/ui';
import { NoticeArchiveList } from '@/components/campus/NoticeArchive';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

const SECTION_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Noticeboard archive. Port of
 * `app/(shell)/(app)/campus/noticeboard/archive/page.js`. A record of past
 * noticeboard activity (`status = 'archived'`), read per request through the
 * student's own session (the archive policy decides visibility). Gated by
 * requireUser.
 */
export const Route = createFileRoute('/campus/noticeboard/archive')({
  loader: shellLoader({
    gate: true,
    data: async ({ search }) => {
      await requireUser();
      const section = typeof search.section === 'string' && SECTION_KEY.test(search.section) ? search.section : null;
      const supabase = await getServerClient();
      const { sections, total, unavailable } = await listNoticeArchive(supabase);
      return { section, sections, total, unavailable: Boolean(unavailable) };
    },
  }),
  head: () => publicHead({ title: 'Noticeboard archive' }),
  component: NoticeArchivePage,
});

function NoticeArchivePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { section, sections, total, unavailable } = data;

  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          eyebrow="Noticeboard"
          title="Archive"
          description={
            total
              ? `${total} records of past activities and displays from campus noticeboards, grouped by the board they came from.`
              : 'Records of past activities and displays from campus noticeboards.'
          }
          back={{ href: ROUTES.noticeboard, label: 'Noticeboard' }}
        />
        <NoticeArchiveList sections={sections} activeSection={section} unavailable={unavailable} />
      </div>
    </Shell>
  );
}
