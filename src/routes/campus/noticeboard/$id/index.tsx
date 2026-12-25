import { createFileRoute, notFound } from '@tanstack/react-router';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { getNotice, getNoticeArchiveEntry } from '@/lib/data/campus';
import { ROUTES, UUID_REGEX } from '@/lib/constants';
import { PageHeader, Badge, Notice, Card, LinkButton } from '@/components/ui';
import { NoticeArchiveRecord } from '@/components/campus/NoticeArchive';
import { NoticeGallery } from '@/components/campus/NoticeGallery';
import { ReportDialog } from '@/components/social/ReportDialog';
import { LinkifiedText } from '@/components/content/LinkifiedText';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';
import { formatDate, formatDateTime } from '@/lib/utils';

/**
 * One official notice (spec §27). Port of
 * `app/(shell)/(app)/campus/noticeboard/[id]/page.js`. Read-only for students.
 * An archived notice registered as an archive record is readable by students
 * and presented as a historical record; any other unpublished notice is
 * staff-only (404 for non-staff). Gated by requireUser; 404s thrown from the
 * loader.
 */
export const Route = createFileRoute('/campus/noticeboard/$id/')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const actor = toActor(user);
      const notice = await getNotice(supabase, params.id);
      if (!notice) throw notFound();

      const isStaff = can(actor, 'manage_notices') || can(actor, 'moderate_all');
      const archiveEntry = notice.status === 'archived' ? await getNoticeArchiveEntry(supabase, notice.id) : null;
      if (notice.status !== 'published' && !archiveEntry && !isStaff) throw notFound();

      const expired = Boolean(notice.expires_at && new Date(notice.expires_at) <= new Date());

      return {
        notice,
        archiveEntry,
        isArchivedMode: Boolean(archiveEntry),
        expired,
        canManage: can(actor, 'manage_notices'),
        canReport: can(actor, 'report_content'),
      };
    },
  }),
  head: async ({ params }) => {
    if (!UUID_REGEX.test(params.id)) return publicHead({ title: 'Notice' });
    const supabase = await getServerClient();
    const notice = await getNotice(supabase, params.id);
    return publicHead({ title: notice?.title || 'Notice' });
  },
  component: NoticePage,
});

function NoticePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { notice, archiveEntry, isArchivedMode, expired, canManage, canReport } = data;

  if (isArchivedMode) {
    return (
      <Shell frame={frame}>
        <div className="flex flex-col gap-4">
          <PageHeader
            title={notice.title}
            back={{ href: ROUTES.noticeArchive(archiveEntry.section_key), label: 'Archive' }}
            action={
              canManage ? (
                <LinkButton href={`/campus/noticeboard/${notice.id}/edit`} size="sm" variant="secondary">
                  Edit record
                </LinkButton>
              ) : null
            }
          />
          <NoticeArchiveRecord notice={notice} entry={archiveEntry} />
          <div className="flex items-center justify-between">
            <a href={ROUTES.noticeArchive()} className="text-2xs text-muted underline hover:text-ink">
              All archive records
            </a>
            {canReport ? <ReportDialog targetType="post" targetRef={notice.id} label="this record" /> : null}
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title={notice.title} back={{ href: '/campus/noticeboard', label: 'Noticeboard' }} />

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">Official</Badge>
          <Badge>{notice.category}</Badge>
          {notice.pinned ? <Badge>Pinned</Badge> : null}
          {notice.status !== 'published' ? <Badge tone="danger">{notice.status}</Badge> : null}
        </div>

        {expired ? (
          <Notice tone="warning" icon="clock">
            This notice expired on {formatDate(notice.expires_at)}. It stays online for reference.
          </Notice>
        ) : null}

        <Card className="flex flex-col gap-3 p-4">
          <p className="user-text whitespace-pre-wrap text-[0.9375rem] leading-relaxed"><LinkifiedText text={notice.body} /></p>
          <p className="text-2xs text-muted">
            Published {formatDateTime(notice.published_at || notice.created_at)}
            {notice.updated_by ? ' · edited by staff' : ''}
          </p>
        </Card>

        <NoticeGallery postId={notice.id} />
        <div className="flex items-center justify-between">
          <Link href="/campus/noticeboard" className="text-2xs text-muted underline hover:text-ink">
            All notices
          </Link>
          {canReport ? <ReportDialog targetType="post" targetRef={notice.id} label="this notice" /> : null}
        </div>
      </div>
    </Shell>
  );
}
