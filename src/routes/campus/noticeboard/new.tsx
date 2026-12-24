import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { can, toActor } from '@/lib/permissions/authorization';
import { PageHeader, Notice } from '@/components/ui';
import { NoticeForm } from '@/components/campus/NoticeForm';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/**
 * Create a notice. Port of `app/(shell)/(app)/campus/noticeboard/new/page.js`.
 * Staff-only (manage_notices): a student sees the "cannot manage" notice.
 */
export const Route = createFileRoute('/campus/noticeboard/new')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const canManage = can(toActor(user), 'manage_notices');
      return { canManage, username: user.profile?.username };
    },
  }),
  head: () => publicHead({ title: 'New notice' }),
  component: NewNoticePage,
});

function NewNoticePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { canManage, username } = data;
  return (
    <Shell frame={frame}>
      {!canManage ? (
        <Notice tone="warning">You cannot manage notices.</Notice>
      ) : (
        <div className="flex flex-col gap-4">
          <PageHeader title="New notice" back={{ href: '/campus/noticeboard/manage', label: 'Manage notices' }} />
          <NoticeForm username={username} />
        </div>
      )}
    </Shell>
  );
}
