import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { getPostDetail } from '@/lib/data/feed';
import { ROUTES, UUID_REGEX } from '@/lib/constants';
import { PageHeader, Notice } from '@/components/ui';
import { ShareButton } from '@/components/social/ShareButton';
import { PostCard } from '@/components/posts/PostCard';
import { CommentThread } from '@/components/posts/CommentThread';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Post detail (spec §13). Port of `app/(shell)/(app)/post/[id]/page.js`. */
export const Route = createFileRoute('/post/$id')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const actor = toActor(user);
      const detail = await getPostDetail(supabase, params.id, { currentProfileId: user.profile.id });
      if (!detail?.post) throw notFound();
      const { post, comments } = detail;
      const closed = post.status === 'deleted' || post.status === 'removed' || post.status === 'hidden';
      return {
        post,
        comments,
        closed,
        meId: user.profile.id,
        canComment: can(actor, 'create_comments'),
        canModerate: can(actor, 'remove_posts'),
      };
    },
  }),
  head: async ({ params }) => {
    if (!UUID_REGEX.test(params.id)) return publicHead({ title: 'Post not found' });
    const user = await requireUser().catch(() => null);
    const supabase = await getServerClient();
    const detail = await getPostDetail(supabase, params.id, { currentProfileId: user?.profile.id });
    const post = detail?.post;
    if (!post) return publicHead({ title: 'Post not found' });
    const title = post.title || (post.body ? `${post.body.slice(0, 60)}${post.body.length > 60 ? '…' : ''}` : 'Post');
    return publicHead({ title, description: post.body?.slice(0, 160) || undefined });
  },
  component: PostDetailPage,
});

function PostDetailPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { post, comments, closed, meId, canComment, canModerate } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title={post.kind === 'discussion' ? 'Discussion' : post.kind === 'poll' ? 'Poll' : 'Post'}
          back={{ href: ROUTES.home, label: 'Home' }}
          action={<ShareButton path={`/post/${post.id}`} title={post.title || 'A post on Campus+'} />}
        />
        {post.status === 'removed' || post.status === 'hidden' ? (
          <Notice tone="warning" icon="flag">
            This post is {post.status} and is only visible to you and moderators.
          </Notice>
        ) : null}
        <PostCard
          post={post}
          currentUserId={meId}
          canModerate={canModerate}
          reactions={{ count: post.reaction_count || 0, mine: Boolean(post.reacted_by_me) }}
          poll={post.poll}
          detail
        />
        {!closed ? (
          <CommentThread
            comments={comments}
            postId={post.id}
            currentUserId={meId}
            canComment={canComment}
            commentDisabledReason="Your account cannot comment right now."
          />
        ) : (
          <p className="text-[0.8125rem] text-muted">
            Comments are closed on this post.{' '}
            <a href={ROUTES.home} className="underline">
              Back to the feed
            </a>
          </p>
        )}
      </div>
    </Shell>
  );
}
