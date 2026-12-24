import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { PAGE_SIZE } from '@/lib/constants';
import { PageHeader, LinkButton } from '@/components/ui';
import { NotificationList, NotificationError } from '@/components/notifications/NotificationList';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Notifications (spec §47). Port of `app/(shell)/(app)/notifications/page.js`. */
export const Route = createFileRoute('/notifications')({
  loader: shellLoader({
    gate: true,
    data: async ({ search }) => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const offset = Math.max(0, Number.parseInt(String(search.offset || '0'), 10) || 0);
      const limit = PAGE_SIZE.notifications;
      const { data, error, count } = await supabase
        .from('notifications')
        .select('id, type, title, body, url, reference_type, reference_id, actor_id, read_at, created_at', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
      const personTypes = ['dm_new', 'mention', 'comment', 'reply', 'reaction', 'marketplace_message', 'marketplace_rating', 'community_activity', 'club_activity'];
      const personSet = new Set(personTypes);
      const actorIds = [...new Set((data || []).filter((row) => personSet.has(row.type) && row.actor_id).map((row) => row.actor_id))];
      const { data: actors } = actorIds.length
        ? await supabase.from('public_profiles').select('id,username,display_name,is_active').in('id', actorIds).eq('is_active', true)
        : { data: [] };
      const byId = Object.fromEntries((actors || []).map((actor) => [actor.id, actor]));
      const items = (data || []).map(({ actor_id, ...row }) => ({ ...row, actor: personSet.has(row.type) ? byId[actor_id] || null : null }));
      const hasMore = typeof count === 'number' ? offset + items.length < count : items.length === limit;
      return { offset, limit, items, hasMore, error: Boolean(error), username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Notifications' }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { offset, limit, items, hasMore, error, username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Notifications"
          description="Replies, mentions, messages and official updates addressed to you."
        />
        {error ? (
          <NotificationError />
        ) : (
          <>
            <NotificationList items={items} />
            {hasMore ? (
              <div className="flex justify-center">
                <LinkButton href={`/notifications?offset=${offset + limit}`} size="sm" variant="secondary">
                  Older notifications
                </LinkButton>
              </div>
            ) : null}
            {offset > 0 ? (
              <p className="text-center">
                <LinkButton href="/notifications" size="sm" variant="ghost">
                  Back to the newest
                </LinkButton>
              </p>
            ) : null}
          </>
        )}
        <p className="pb-2 text-center text-2xs text-muted">
          Signed in as @{username} · notification prefs live in Settings.
        </p>
      </div>
    </Shell>
  );
}
