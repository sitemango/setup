import { createFileRoute } from '@tanstack/react-router';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { can, isInstitutional, toActor } from '@/lib/permissions/authorization';
import { listPublishedNotices } from '@/lib/data/public-cache';
import { ROUTES, PAGE_SIZE } from '@/lib/constants';
import { PageHeader, EmptyState, Notice, LinkButton, Card } from '@/components/ui';
import { ContentCard } from '@/components/content/ContentCard';
import { NoticeGallery } from '@/components/campus/NoticeGallery';
import { NoticeboardViews } from '@/components/campus/NoticeArchive';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';
import { formatDate } from '@/lib/utils';

/**
 * Noticeboard (spec §27). Port of `app/(shell)/(app)/campus/noticeboard/page.js`.
 * Official only (staff roles). Campus-internal: migration 080 restricts the
 * published policy to institutional accounts. Current notices only; history is
 * in /archive. Served from the short public cache. Gated by requireUser.
 */
export const Route = createFileRoute('/campus/noticeboard/')({
  loader: shellLoader({
    gate: true,
    data: async ({ search }) => {
      const user = await requireUser();
      const actor = toActor(user);
      const offset = Math.max(0, Number.parseInt(String(search.offset || '0'), 10) || 0);
      const category = typeof search.category === 'string' && search.category ? search.category : null;
      const institutional = isInstitutional(actor);
      const { items, unavailable } = institutional
        ? await listPublishedNotices({ limit: PAGE_SIZE.default, offset, category })
        : { items: [], unavailable: false };
      return {
        institutional,
        items,
        unavailable: Boolean(unavailable),
        offset,
        category,
        canManage: can(actor, 'manage_notices'),
      };
    },
  }),
  head: () => publicHead({ title: 'Noticeboard' }),
  component: NoticeboardPage,
});

function NoticeboardPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { institutional, items, unavailable, offset, category, canManage } = data;

  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Noticeboard"
          description="Official notices from the campus. Published by staff roles only."
          back={{ href: ROUTES.campus, label: 'Campus' }}
          action={canManage ? <LinkButton href="/campus/noticeboard/manage" size="sm">Manage notices</LinkButton> : null}
        />

        {institutional ? null : (
          <Notice tone="neutral" icon="info">
            The noticeboard is published to campus members. Your account signs in with an
            email address outside the campus, so notices are not shown here.
          </Notice>
        )}

        {institutional ? (
          <Card className="flex flex-wrap items-center gap-1.5 p-3">
            <NoticeboardViews active="current" />
            <span className="rule mx-1 h-5 w-px" aria-hidden="true" />
            <Link href="/campus/noticeboard" className="chip" data-active={!category ? 'true' : 'false'}>
              Everything
            </Link>
            {['important', 'academic', 'event', 'opportunity', 'general'].map((value) => (
              <Link key={value} href={`/campus/noticeboard?category=${value}`} className="chip" data-active={category === value ? 'true' : 'false'}>
                {value}
              </Link>
            ))}
          </Card>
        ) : null}

        {unavailable ? (
          <Notice tone="warning" icon="flag">
            Notices could not be loaded right now.
          </Notice>
        ) : null}

        {institutional && !unavailable && !items.length ? (
          <EmptyState
            icon="megaphone"
            title={category ? 'No notices in this category' : 'No notices yet'}
            description="When the campus publishes an official notice it appears here. Past activity is kept in the archive."
            action={<LinkButton href={ROUTES.noticeArchive()} size="sm" variant="secondary" icon="archive">Open the archive</LinkButton>}
          />
        ) : null}

        <section aria-label="Notices" className="flex flex-col gap-3">
          {items.map((notice) => (
            <div key={notice.id}>
              <NoticeGallery postId={notice.id} coverOnly />
              <ContentCard
                href={ROUTES.notice(notice.id)}
                title={notice.title}
                description={notice.body}
                icon="megaphone"
                official
                badges={[
                  { label: notice.category, tone: notice.importance === 'critical' || notice.importance === 'high' ? 'accent' : 'neutral' },
                  ...(notice.pinned ? [{ label: 'Pinned' }] : []),
                ]}
                meta={[`Published ${formatDate(notice.published_at || notice.created_at)}`]}
              />
            </div>
          ))}
        </section>

        {items.length === PAGE_SIZE.default ? (
          <div className="flex justify-between">
            {offset > 0 ? (
              <LinkButton href={`/campus/noticeboard?offset=${Math.max(0, offset - PAGE_SIZE.default)}`} size="sm" variant="ghost">Newer</LinkButton>
            ) : (
              <span />
            )}
            <LinkButton href={`/campus/noticeboard?offset=${offset + PAGE_SIZE.default}`} size="sm" variant="secondary">
              Older notices
            </LinkButton>
          </div>
        ) : null}
      </div>
    </Shell>
  );
}
