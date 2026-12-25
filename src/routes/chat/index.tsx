import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { listConversations } from '@/lib/data/messaging';
import { PageHeader, Notice } from '@/components/ui';
import { NewConversation } from '@/components/chat/NewConversation';
import { ConversationList } from '@/components/chat/ConversationList';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/**
 * Messages (spec §21). Port of `app/(shell)/(app)/chat/page.js`.
 *
 * One inbox for every conversation kind: direct messages, community chats and
 * study groups. Sellers, organizers and project creators are all reached through
 * this same DM system — there is no separate "contact" channel anywhere.
 */
export const Route = createFileRoute('/chat/')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const actor = toActor(user);
      const { conversations, unavailable } = await listConversations(supabase, user.profile.id);
      return {
        conversations,
        unavailable,
        canMessage: can(actor, 'send_messages'),
        currentUserId: user.profile.id,
      };
    },
  }),
  head: () => publicHead({ title: 'Messages' }),
  component: ChatPage,
});

function ChatPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { conversations, unavailable, canMessage, currentUserId } = data;

  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Messages"
          description="Direct messages, community chats and study groups."
        />

        <NewConversation canMessage={canMessage} />

        {unavailable ? (
          <Notice tone="warning" icon="flag">
            Messages could not be loaded right now. Refresh to try again.
          </Notice>
        ) : null}

        {!unavailable ? (
          <ConversationList initialConversations={conversations} currentUserId={currentUserId} />
        ) : null}
      </div>
    </Shell>
  );
}
