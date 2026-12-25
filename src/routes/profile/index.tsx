import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, isVisitor, showsRoleBadge, toActor } from '@/lib/permissions/authorization';
import { getProfileCounts } from '@/lib/data/profiles';
import { getPostsByAuthor } from '@/lib/data/feed';
import { LiveFeedSync } from '@/components/social/LiveFeedSync';
import { ROUTES } from '@/lib/constants';
import { PageHeader, LinkButton, EmptyState, Badge, IdentityMark, StaffDot, Notice } from '@/components/ui';
import { PostCard } from '@/components/posts/PostCard';
import { LinkifiedText } from '@/components/content/LinkifiedText';
import { ProfileAchievements, getProfileAchievements } from '@/components/profile/ProfileAchievements';
import { CampusProfileCard } from '@/components/profile/profile-card/CampusProfileCard';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';
import { formatDate } from '@/lib/utils';

/** Own profile (spec §12, §50). Port of `app/(shell)/(app)/profile/page.js`. */
export const Route = createFileRoute('/profile/')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const actor = toActor(user);
      const profile = user.profile;
      const [posts, counts, achievements] = await Promise.all([
        getPostsByAuthor(supabase, profile.id, { limit: 20, currentProfileId: user.profile.id }),
        getProfileCounts(supabase, profile.id),
        getProfileAchievements(supabase, profile.id),
      ]);
      return {
        meId: user.profile.id,
        name: profile.display_name || `@${profile.username}`,
        username: profile.username,
        bio: profile.bio,
        branch: profile.branch,
        year: profile.year,
        created_at: profile.created_at,
        visitor: isVisitor({ accountType: user.accountType }),
        visitor_college_name: profile.visitor_college_name,
        visitor_year: profile.visitor_year,
        show_branch_year: profile.show_branch_year,
        allow_dms_from_everyone: profile.allow_dms_from_everyone,
        posts,
        counts,
        achievements,
        showsRoleBadge: showsRoleBadge(actor),
        canModerate: can(actor, 'remove_posts'),
        canModerateAll: can(actor, 'moderate_all'),
      };
    },
  }),
  head: () => publicHead({ title: 'Your profile' }),
  component: ProfilePage,
});

function ProfilePage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const {
    meId, name, username, bio, branch, year, created_at, visitor, visitor_college_name, visitor_year,
    show_branch_year, allow_dms_from_everyone, posts, counts, achievements, showsRoleBadge, canModerate, canModerateAll,
  } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <LiveFeedSync />
        <PageHeader
          title={name}
          description={`@${username}`}
          action={
            <div className="flex items-center gap-2">
              <LinkButton href={ROUTES.settings} size="sm" icon="settings">Edit profile</LinkButton>
            </div>
          }
        />
        <CampusProfileCard name={name} username={username} elevated>
          <div className="flex items-start gap-4">
            <IdentityMark name={name} username={username} size={48} tone="accent" square={false} />
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-[1.0625rem] font-semibold">
                <span className="truncate">{name}</span>
                {showsRoleBadge ? <StaffDot label="Campus+ staff" /> : null}
              </h2>
              {bio ? <p className="user-text mt-2 text-[0.9375rem] leading-relaxed"><LinkifiedText text={bio} mentions /></p> : (
                <p className="mt-2 text-[0.8125rem] text-muted">No bio yet. Add one in settings.</p>
              )}
              <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted">
                {branch || year ? <dd>{[branch, year].filter(Boolean).join(' · ')}</dd> : null}
                {visitor && (visitor_college_name || visitor_year) ? (
                  <dd>{[visitor_year, visitor_college_name].filter(Boolean).join(' at ')}<span className="text-muted"> (external)</span></dd>
                ) : null}
                <dd>Joined {formatDate(created_at)}</dd>
                <dd>{counts.posts} post{counts.posts === 1 ? '' : 's'}</dd>
                <dd>{counts.comments} comment{counts.comments === 1 ? '' : 's'}</dd>
              </dl>
              <p className="mt-3 flex flex-wrap items-center gap-2">
                <a href={ROUTES.user(username)} className="text-2xs font-semibold text-muted underline hover:text-ink">
                  View my public profile
                </a>
                {show_branch_year === false ? <Badge>Branch &amp; year hidden</Badge> : null}
                {allow_dms_from_everyone === false ? <Badge>DMs restricted</Badge> : null}
              </p>
            </div>
          </div>
        </CampusProfileCard>
        <Notice tone="neutral" icon="shield">
          Your institutional email and account details are private. Other students only ever see your
          username, display name and what you post.
        </Notice>
        <ProfileAchievements data={achievements} owner moderator={canModerateAll} />
        <section aria-label="Your posts" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Your posts</h2>
          {posts.length === 0 ? (
            <EmptyState
              icon="sparkle"
              title="No posts yet"
              description="Share something on the campus feed — text and GIFs only."
              action={<LinkButton href={ROUTES.home} variant="primary" size="sm">Go to home</LinkButton>}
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
