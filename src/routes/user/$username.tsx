import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { getPublicProfile, getProfileCounts, isBlockingProfile } from '@/lib/data/profiles';
import { getPostsByAuthor } from '@/lib/data/feed';
import { LiveFeedSync } from '@/components/social/LiveFeedSync';
import { ROUTES, USERNAME_REGEX } from '@/lib/constants';
import { Badge, EmptyState, IdentityMark, PageHeader, StaffDot } from '@/components/ui';
import { ShareButton } from '@/components/social/ShareButton';
import { PostCard } from '@/components/posts/PostCard';
import { LinkifiedText } from '@/components/content/LinkifiedText';
import { ProfileActions } from '@/components/profile/ProfileActions';
import { FollowButton } from '@/components/profile/FollowButton';
import { ProfileAchievements, getProfileAchievements } from '@/components/profile/ProfileAchievements';
import { CampusProfileCard } from '@/components/profile/profile-card/CampusProfileCard';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';
import { formatDate } from '@/lib/utils';

/** Public profile (spec §12). Port of `app/(shell)/(app)/user/[username]/page.js`. */
export const Route = createFileRoute('/user/$username')({
  beforeLoad: ({ params }) => {
    if (!USERNAME_REGEX.test(String(params.username || '').toLowerCase())) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const actor = toActor(user);
      const handle = String(params.username || '').toLowerCase();
      const profile = await getPublicProfile(supabase, handle);
      if (!profile || profile.is_active === false) throw notFound();
      const isSelf = profile.id === user.profile.id;
      const [posts, counts, blockedByMe, followResult, achievements] = await Promise.all([
        getPostsByAuthor(supabase, profile.id, { limit: 20, currentProfileId: user.profile.id }),
        getProfileCounts(supabase, profile.id),
        isBlockingProfile(supabase, user.profile.id, profile.id),
        isSelf ? Promise.resolve({ data: null, error: null }) : supabase.from('user_follows').select('followed_id').eq('follower_id', user.profile.id).eq('followed_id', profile.id).maybeSingle(),
        getProfileAchievements(supabase, profile.id),
      ]);
      return {
        isSelf,
        meId: user.profile.id,
        name: profile.display_name || `@${profile.username}`,
        profile,
        posts,
        counts,
        achievements,
        blockedByMe,
        initialFollowing: Boolean(followResult.data),
        followUnavailable: Boolean(followResult.error),
        canModerate: can(actor, 'remove_posts'),
        canModerateAll: can(actor, 'moderate_all'),
        canMessage: can(actor, 'send_messages'),
        canBlock: can(actor, 'block_users'),
        canReport: can(actor, 'report_content'),
      };
    },
  }),
  head: async ({ params }) => {
    const supabase = await getServerClient();
    const profile = await getPublicProfile(supabase, String(params.username || '').toLowerCase());
    return publicHead({ title: profile ? `${profile.display_name || `@${profile.username}`} (@${profile.username})` : 'Profile not found' });
  },
  component: UserProfilePage,
});

function UserProfilePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const {
    isSelf, meId, name, profile, posts, counts, achievements, blockedByMe, initialFollowing, followUnavailable,
    canModerate, canModerateAll, canMessage, canBlock, canReport,
  } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <LiveFeedSync />
        <PageHeader
          title={name}
          back={{ href: ROUTES.home, label: 'Home' }}
          action={
            <div className="flex flex-wrap items-center justify-end gap-2">
              {!isSelf && !blockedByMe ? (
                <FollowButton
                  key={`${profile.id}:${initialFollowing}`}
                  currentUserId={meId}
                  profileId={profile.id}
                  username={profile.username}
                  initialFollowing={initialFollowing}
                  unavailable={followUnavailable}
                />
              ) : null}
              <ShareButton path={`/user/${profile.username}`} title={`@${profile.username} on Campus+`} />
              <ProfileActions
                profileId={profile.id}
                username={profile.username}
                isSelf={isSelf}
                isBlocked={blockedByMe}
                canMessage={canMessage}
                canBlock={canBlock}
                canReport={canReport}
              />
            </div>
          }
        />
        <CampusProfileCard name={name} username={profile.username}>
          <div className="flex items-start gap-4">
            <IdentityMark name={name} username={profile.username} size={48} tone="accent" square={false} />
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-[1.0625rem] font-semibold">
                <span className="truncate">{name}</span>
                {profile.is_staff ? <StaffDot label="Campus+ staff" /> : null}
                {profile.is_external && profile.is_contributor ? (
                  <Badge tone="accent" title="An outside contributor allowed to publish on Campus+">
                    External Contributor
                  </Badge>
                ) : null}
              </h2>
              <p className="mt-0.5 text-[0.8125rem] text-muted">@{profile.username}</p>
              {profile.bio ? <p className="user-text mt-2 text-[0.9375rem] leading-relaxed"><LinkifiedText text={profile.bio} mentions /></p> : null}
              <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted">
                {profile.branch || profile.year ? (
                  <div className="flex items-center gap-1">
                    <dt className="sr-only">Branch and year</dt>
                    <dd>{[profile.branch, profile.year].filter(Boolean).join(' · ')}</dd>
                  </div>
                ) : null}
                {profile.is_external && (profile.visitor_college_name || profile.visitor_year) ? (
                  <div className="flex items-center gap-1">
                    <dt className="sr-only">External account, college and year</dt>
                    <dd>
                      {[profile.visitor_year, profile.visitor_college_name].filter(Boolean).join(' at ')}
                      <span className="text-muted"> · external</span>
                    </dd>
                  </div>
                ) : null}
                <div className="flex items-center gap-1">
                  <dt className="sr-only">Joined</dt>
                  <dd>Joined {formatDate(profile.created_at)}</dd>
                </div>
                <div className="flex items-center gap-1">
                  <dt className="sr-only">Posts</dt>
                  <dd>{counts.posts} post{counts.posts === 1 ? '' : 's'}</dd>
                </div>
                <div className="flex items-center gap-1">
                  <dt className="sr-only">Comments</dt>
                  <dd>{counts.comments} comment{counts.comments === 1 ? '' : 's'}</dd>
                </div>
                {profile.marketplace_completed_count > 0 ? (
                  <div className="flex items-center gap-1">
                    <dt className="sr-only">Completed marketplace deals</dt>
                    <dd>{profile.marketplace_completed_count} completed deal{profile.marketplace_completed_count === 1 ? '' : 's'}</dd>
                  </div>
                ) : null}
              </dl>
              {blockedByMe ? (
                <p className="mt-2">
                  <Badge tone="danger">You blocked this student</Badge>
                </p>
              ) : null}
            </div>
          </div>
        </CampusProfileCard>
        <ProfileAchievements data={achievements} owner={isSelf} moderator={canModerateAll} />
        <section aria-label="Posts" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Posts</h2>
          {posts.length === 0 ? (
            <EmptyState
              icon="comment"
              title={isSelf ? 'You have not posted yet' : `${name} has not posted yet`}
              description={isSelf ? 'Anything you publish on the campus feed appears here.' : undefined}
              action={isSelf ? <a href={ROUTES.home} className="underline">Go to the feed</a> : null}
            />
          ) : null}
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={meId}
              canModerate={canModerate}
              reactions={{ count: post.reaction_count || 0, mine: Boolean(post.reacted_by_me) }}
              poll={post.poll}
            />
          ))}
        </section>
      </div>
    </Shell>
  );
}
