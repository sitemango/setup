import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { PageHeader, LinkButton, Notice, Card } from '@/components/ui';
import { NoticeDelete } from '@/components/campus/NoticeDelete';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/**
 * Manage notices. Port of `app/(shell)/(app)/campus/noticeboard/manage/page.js`.
 * Staff-only (manage_notices): a student sees the "cannot manage" notice; staff
 * see the notice list (latest 100) with edit + delete actions.
 */
export const Route = createFileRoute('/campus/noticeboard/manage')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const canManage = can(toActor(user), 'manage_notices');
      let notices = null;
      let error = false;
      if (canManage) {
        const db = await getServerClient();
        const res = await db
          .from('notices')
          .select('id,title,status,pinned,expires_at')
          .order('created_at', { ascending: false })
          .limit(100);
        notices = res.data;
        error = Boolean(res.error);
      }
      return { canManage, notices, error };
    },
  }),
  head: () => publicHead({ title: 'Manage notices' }),
  component: ManageNoticesPage,
});

function ManageNoticesPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { canManage, notices, error } = data;
  return (
    <Shell frame={frame}>
      {!canManage ? (
        <Notice tone="warning">You cannot manage notices.</Notice>
      ) : (
        <div className="flex flex-col gap-4">
          <PageHeader
            title="Manage notices"
            back={{ href: '/campus/noticeboard', label: 'Noticeboard' }}
            action={<LinkButton href="/campus/noticeboard/new" size="sm">New notice</LinkButton>}
          />
          {error ? (
            <Notice tone="warning">Notices could not be loaded.</Notice>
          ) : !notices?.length ? (
            <p className="text-sm text-muted">No notices yet.</p>
          ) : (
            notices.map((notice) => (
              <Card key={notice.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold">{notice.title}</p>
                  <p className="text-xs text-muted">
                    {notice.status}
                    {notice.pinned ? ' · pinned' : ''}
                    {notice.expires_at ? ` · expires ${notice.expires_at.slice(0, 10)}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={`/campus/noticeboard/${notice.id}/edit`} size="sm" variant="secondary">
                    Edit
                  </LinkButton>
                  <NoticeDelete id={notice.id} />
                </div>
              </Card>
            ))
          )}
        </div>
      )}
    </Shell>
  );
}
