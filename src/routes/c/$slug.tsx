import { createFileRoute, notFound } from '@tanstack/react-router';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import {
  getCommunityBySlug,
  getCommunityMembership,
  listCommunityMembers,
  listJoinRequests,
  getCommunityChatConversation,
  listOpportunities,
} from '@/lib/data/campus';
import { getCommunityJoinRequest } from '@/lib/data/clubs';
import { getCommunityPosts } from '@/lib/data/feed';
import { listPublishedEvents } from '@/lib/data/public-cache';
import {
  getPublicClubBySlug,
  listPublicClubs,
  listPublicClubAnnouncements,
  isPubliclyListedClub,
} from '@/lib/data/public';
import { relatedClubs } from '@/lib/discovery/public';
import { ClubCard } from '@/components/clubs/ClubCard';
import { ROUTES, CLUB_SLUG_REGEX, CLUB_ORGANIZATION_TYPE_LABELS } from '@/lib/constants';
import { clubMetadata, noindexMetadata, clubSchema, breadcrumbs } from '@/lib/seo';
import { publicHead } from '@/src/compat/head';
import { shellLoader, Shell } from '@/src/shell';
import JsonLd from '@/components/seo/JsonLd';
import { readIntent } from '@/lib/auth/return-to';
import { PageHeader, Badge, Card, EmptyState, LinkButton, Notice, SectionHeader, StaffDot } from '@/components/ui';
import { Icon } from '@/components/ui/icons';
import { ContentCard } from '@/components/content/ContentCard';
import { LinkifiedText } from '@/components/content/LinkifiedText';
import { ExternalLink } from '@/components/content/ExternalLink';
import { IdentityLine } from '@/components/identity/IdentityLine';
import { PostComposer } from '@/components/posts/PostComposer';
import { LiveFeedSync } from '@/components/social/LiveFeedSync';
import { CommunityActions } from '@/components/communities/CommunityActions';
import { MessageButton } from '@/components/social/MessageButton';
import { ReportDialog } from '@/components/social/ReportDialog';
import { ClubHeroIdentity } from '@/components/clubs/ClubHeroIdentity';
import { ClubMembersPanel } from '@/components/clubs/ClubMembersPanel';
import { GuestActionPrompt, IntentNotice } from '@/components/auth/GuestActionPrompt';
import { ShareButton } from '@/components/social/ShareButton';
import { SpaceGallery } from '@/components/campus/SpaceGallery';
import { formatDate, relativeTime, truncate } from '@/lib/utils';

/**
 * The canonical club profile at `/c/<slug>` (spec §28, public discovery). Port
 * of `app/(shell)/(public)/c/[slug]/page.js`.
 *
 * ONE page for everyone. The base record is the anonymous public projection
 * from `getPublicClubBySlug`; a signed-in student additionally reads the full
 * `communities` row through their own session (RLS decides visibility). All
 * viewer-specific data — members, chat, join requests, opportunities, full feed
 * posts, moderation — is fetched only when a real profile exists and rendered
 * only in that branch. Server-resolved permission flags and the viewer's
 * profile id/name are flattened into the (JSON-safe) loader payload; `chat` is
 * reduced to its id.
 */
export const Route = createFileRoute('/c/$slug')({
  beforeLoad: ({ params }) => {
    // Exact slug only: no lowercasing, no UUID lookup, no fuzzy match.
    if (!CLUB_SLUG_REGEX.test(params.slug)) throw notFound();
  },
  loader: shellLoader({
    data: async ({ params, search }) => {
    const { slug } = params;
    const intent = readIntent(search as Record<string, unknown>);

    const publicResult = await getPublicClubBySlug(slug);
    const user = await getCurrentUser();
    const viewer = user?.profile ? user : null;

    // A read failure is not a 404 for a signed-in visitor (they can fall back
    // to their RLS-scoped read); it IS an honest unavailable state for a guest.
    const readUnavailable = Boolean(publicResult.unavailable);

    const publicClub = publicResult.item;
    let club = publicClub;
    let supabase = null;
    if (viewer) {
      supabase = await getServerClient();
      if (supabase) {
        const fullRecord = await getCommunityBySlug(supabase, slug);
        if (fullRecord && fullRecord.kind === 'club') club = fullRecord;
      }
    }
    const clubMissing = !club || club.kind !== 'club';

    const publiclyListed = Boolean(publicClub && isPubliclyListedClub(publicClub));
    const canonicalPath = ROUTES.club(slug);
    const actor = viewer ? toActor(viewer) : null;
    const isStaff = viewer
      ? can(actor, 'manage_clubs') || can(actor, 'moderate_communities') || can(actor, 'moderate_all')
      : false;
    const statusGateFailed = Boolean(club) && club.status !== 'published' && !isStaff && club.created_by !== viewer?.profile.id;
    const unavailableForGuest = readUnavailable && !viewer;
    const notFound404 = !unavailableForGuest && (clubMissing || statusGateFailed);
    if (notFound404) throw notFound();

    let membership = null;
    let joinRequest = null;
    let members: unknown[] = [];
    let opportunities = { items: [] };
    let chat: any = null;
    let chatId = null;
    let posts: unknown[] = [];
    let requests: unknown[] = [];
    let isMember = false;
    let isOwner = false;
    let canManage = false;
    let canPostHere = false;
    let canJoin = false;
    let canChat = false;

    if (viewer && supabase && !notFound404) {
      [membership, joinRequest, members, opportunities, chat, posts] = await Promise.all([
        getCommunityMembership(supabase, club.id, viewer.profile.id),
        getCommunityJoinRequest(supabase, club.id, viewer.profile.id),
        listCommunityMembers(supabase, club.id, { limit: 60 }),
        listOpportunities(supabase, { limit: 5, clubId: club.id }),
        getCommunityChatConversation(supabase, club.id),
        getCommunityPosts(supabase, club.id, { limit: 6, currentProfileId: viewer.profile.id }),
      ]);
      chatId = chat?.id || null;
      isMember = membership?.status === 'active';
      isOwner = isMember && membership?.role === 'owner';
      canManage = isStaff || isOwner || (isMember && membership?.role === 'moderator');
      if (canManage) requests = await listJoinRequests(supabase, club.id);
      canPostHere = (isMember || isStaff) && can(actor, 'create_posts');
      canJoin = club.admin_assigned && (can(actor, 'join_clubs') || can(actor, 'create_communities'));
      canChat = isMember && can(actor, 'send_messages');
    } else if (!viewer && !notFound404) {
      // Only posts whose OWN visibility is public, through the anon projection.
      posts = (await listPublicClubAnnouncements(club.id, { limit: 6 })).items;
    }

    let events: { items: unknown[] } = { items: [] };
    let recommendations: unknown[] = [];
    if (!notFound404) {
      events = await listPublishedEvents({ limit: 5, clubId: club.id, upcoming: true });
      if (publiclyListed) {
        const [byCategory, byType, byAlias] = await Promise.all([
          publicClub.club_category ? listPublicClubs({ category: publicClub.club_category, order: 'name', limit: 100 }) : Promise.resolve({ items: [] }),
          publicClub.organization_type ? listPublicClubs({ organizationType: publicClub.organization_type, order: 'name', limit: 100 }) : Promise.resolve({ items: [] }),
          publicClub.directory_aliases?.trim() ? listPublicClubs({ q: publicClub.directory_aliases.trim().split(/[,;\n]+/)[0].trim(), order: 'name', limit: 100 }) : Promise.resolve({ items: [] }),
        ]);
        recommendations = relatedClubs(publicClub, [
          ...(byCategory.items || []),
          ...(byType.items || []),
          ...(byAlias.items || []),
        ]);
      }
    }

    return {
      slug,
      intent,
      readUnavailable,
      unavailableForGuest,
      publiclyListed,
      canonicalPath,
      club,
      membership,
      joinRequest,
      members,
      opportunities,
      chatId,
      posts,
      requests,
      isMember,
      isOwner,
      canManage,
      canPostHere,
      canJoin,
      canChat,
      isViewer: Boolean(viewer),
      profileId: viewer?.profile.id ?? null,
      profileDisplayName: viewer?.profile.display_name ?? null,
      profileUsername: viewer?.profile.username ?? null,
      events: events.items,
      recommendations,
    };
    },
  }),
  head: async ({ params }) => {
    const { slug } = params;
    if (!CLUB_SLUG_REGEX.test(slug)) return publicHead(noindexMetadata('Club not found'));
    const { item } = await getPublicClubBySlug(slug);
    if (!isPubliclyListedClub(item)) return publicHead(noindexMetadata('Club'));
    return publicHead(clubMetadata(item));
  },
  component: ClubPageRoute,
});

function ClubPageRoute() {
  const data = Route.useLoaderData();
  const body = data.unavailableForGuest ? (
    <div className="flex flex-col gap-3">
      <PageHeader title="Club temporarily unavailable" back={{ href: ROUTES.clubs, label: 'Clubs' }} />
      <Notice tone="warning" icon="flag">This club could not be read right now. Please try again in a moment.</Notice>
    </div>
  ) : (
    <ClubPage data={data} />
  );
  return (
    <Shell frame={data.frame} public>
      {body}
    </Shell>
  );
}

function ClubPage({ data }) {
  const {
    slug, intent, publiclyListed, canonicalPath, club, membership, joinRequest, members,
    opportunities, chatId, posts, requests, isMember, isOwner, canManage, canPostHere,
    canJoin, canChat, isViewer, profileId, profileDisplayName, profileUsername, events, recommendations,
  } = data;

  const owner = (members as any[]).find((member) => member.role === 'owner') || null;

  const activity = isViewer
    ? [
        ...(posts as any[]).slice(0, 3).map((post) => ({
          key: `post-${post.id}`,
          icon: 'megaphone',
          text: `${post.author_display_name || 'A member'} posted ${post.title ? `“${truncate(post.title, 46)}”` : 'an update'}`,
          at: post.created_at,
        })),
        ...(members as any[])
          .sort((a, b) => new Date(b.joined_at) - new Date(a.joined_at))
          .slice(0, 3)
          .map((member) => ({
            key: `member-${member.user_id}`,
            icon: 'users',
            text: `${member.display_name || 'A student'} joined the club`,
            at: member.joined_at,
          })),
      ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 5)
    : [];

  return (
    <div className="flex flex-col gap-4">
      {publiclyListed ? (
        <>
          <JsonLd value={clubSchema(club as any)} />
          <JsonLd value={breadcrumbs([['Campus+', '/'], ['Clubs', ROUTES.clubs], [(club as any).name, ROUTES.club(slug)]])} />
        </>
      ) : null}
      {isViewer ? <LiveFeedSync /> : null}
      {intent && isViewer ? <IntentNotice intent={intent} /> : null}

      <nav aria-label="Breadcrumb" className="text-2xs text-muted">
        <Link href="/" className="underline">Campus+</Link> / <Link href={ROUTES.clubs} className="underline">Clubs</Link> / <span aria-current="page">{club.name}</span>
      </nav>
      <PageHeader
        title={club.name}
        eyebrow={club.club_category ? `${club.club_category} club` : 'Club'}
        description={[club.club_category, CLUB_ORGANIZATION_TYPE_LABELS[club.organization_type], club.member_count != null ? `${club.member_count} member${club.member_count === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}
        back={{ href: ROUTES.clubs, label: 'Clubs' }}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ShareButton path={canonicalPath} label="Share club" title={club.name} />
            {isViewer ? (
              <>
                {canManage ? (
                  <LinkButton href={ROUTES.clubManage(club.id)} size="sm" variant="secondary" icon="sliders">
                    Manage club
                  </LinkButton>
                ) : null}
                {!isOwner ? <ReportDialog targetType="club" targetRef={club.id} label={club.name} /> : null}
              </>
            ) : null}
          </div>
        }
      />

      {!publiclyListed && isViewer ? (
        <Notice tone="info" icon="lock">
          This club is not listed on the open web. It is visible only to the Campus+ students its
          existing privacy settings allow.
        </Notice>
      ) : null}

      {isViewer ? <SpaceGallery postId={club.id} /> : null}
      <Card className="club-hero flex flex-col gap-4 p-4 sm:p-5">
        <ClubHeroIdentity club={club} isMember={isMember} />

        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-2xs text-muted">
          {club.meeting_info ? (
            <span className="flex items-center gap-1.5">
              <Icon name="calendar" size={13} /> <span className="user-text"><LinkifiedText text={club.meeting_info} /></span>
            </span>
          ) : null}
          {club.contact_info ? (
            <span className="flex items-center gap-1.5">
              <Icon name="mail" size={13} /> <span className="user-text"><LinkifiedText text={club.contact_info} /></span>
            </span>
          ) : null}
          {club.external_url ? (
            <span className="flex items-center gap-1.5">
              <Icon name="link" size={13} />
              <ExternalLink url={club.external_url} className="underline">{club.external_url}</ExternalLink>
            </span>
          ) : null}
        </div>

        <div className="rounded-[var(--radius-md)] border border-line bg-surface-2 p-3 text-2xs leading-relaxed text-muted">
          {club.source_url ? (
            <ExternalLink url={club.source_url} className="font-medium text-ink underline">
              Directory source: {club.source_label || club.source_url}
            </ExternalLink>
          ) : (
            <span>{club.source_label ? `Source: ${club.source_label}` : 'Public source and contact details are pending.'}</span>
          )}
          <span className="mt-1 block">Source checked means the cited source lists the organization; Campus+ reviewed reflects a platform review. Administrator assigned means a club administrator has been assigned. None of these labels implies institutional endorsement. Contact details here are the club&apos;s own public contact fields, not a student&apos;s personal contact.</span>
        </div>

        {club.recruitment_info ? (
          <p className="user-text rounded-[var(--radius-md)] border border-line bg-surface-2 p-3 text-2xs leading-relaxed">
            <span className="font-semibold">Recruitment: </span>
            <LinkifiedText text={club.recruitment_info} />
          </p>
        ) : null}

        {isViewer && club.status !== 'published' ? (
          <Notice tone="warning" icon="flag">This club is {club.status}. Only managers and moderators can see it.</Notice>
        ) : null}

        {isViewer ? (
          <CommunityActions
            communityId={club.id}
            slug={club.slug}
            membership={membership}
            joinRequest={joinRequest}
            joinPolicy={club.join_policy}
            canJoin={canJoin}
            joinDisabledReason={!club.admin_assigned ? 'Membership opens after Campus+ staff assign a real club administrator.' : null}
            canChat={canChat}
            chatConversationId={chatId}
            pendingRequests={requests as any[]}
            canManage={canManage}
          />
        ) : (
          <GuestActionPrompt
            title="Join, message and follow this club"
            description="This profile is public. Joining, requesting membership, messaging members and posting announcements require an institutional Campus+ account."
            next={canonicalPath}
            intent="join"
            actionLabel="Sign in to join"
          />
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3 p-4">
            <SectionHeader
              title="Announcements"
              description={isViewer ? "Updates from the club's own feed." : 'Announcements the club has marked public.'}
              icon="megaphone"
              action={isViewer ? (
                <a href={ROUTES.community(club.slug)} className="text-2xs text-muted underline hover:text-ink">Open club feed</a>
              ) : null}
            />
            {isViewer && canPostHere ? <PostComposer communityId={club.id} compact authorName={profileDisplayName} authorUsername={profileUsername} /> : null}
            {(posts as any[]).length ? (
              <ul className="flex flex-col divide-y divide-line">
                {(posts as any[]).map((post) => (
                  <li key={post.id} className="py-2.5 first:pt-0 last:pb-0">
                    {isViewer ? (
                      <a href={ROUTES.post(post.id)} className="text-[0.875rem] font-medium hover:underline">
                        {post.title || truncate(post.body, 92)}
                      </a>
                    ) : (
                      <p className="text-[0.875rem] font-medium">{post.title || truncate(post.body, 92)}</p>
                    )}
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-2xs text-muted">
                      {isViewer ? <span>{post.author_display_name || 'Member'}</span> : <span>Club announcement</span>}
                      <span>·</span>
                      <time dateTime={post.created_at}>{relativeTime(post.created_at)}</time>
                      {post.is_official ? <Badge tone="accent">Official</Badge> : null}
                      {post.kind === 'poll' ? <Badge>Poll</Badge> : null}
                    </p>
                    {post.title && post.body ? (
                      <p className="user-text mt-1 text-[0.8125rem] leading-relaxed text-muted">{truncate(post.body, 160)}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon="megaphone"
                title={isViewer ? 'No announcements yet' : 'No public announcements'}
                description={isViewer ? (canPostHere ? 'Post the first update — it appears here and in the club feed.' : 'Updates from the club will appear here.') : 'This club has not published a public announcement.'}
              />
            )}
          </Card>

          <Card className="flex flex-col gap-3 p-4">
            <SectionHeader title="Upcoming events" icon="calendar" action={
              <Link href="/campus/events" className="text-2xs text-muted underline hover:text-ink">All events</Link>
            } />
            {(events as any[]).length ? (
              (events as any[]).map((event) => (
                <ContentCard
                  key={event.id}
                  href={ROUTES.event(event.id)}
                  title={event.title}
                  description={event.description}
                  icon="calendar"
                  official={event.is_official}
                  badges={[{ label: formatDate(event.starts_on), tone: 'accent' }]}
                  meta={[event.location, event.organizer]}
                />
              ))
            ) : (
              <EmptyState icon="calendar" title="No upcoming events" description="This club has not scheduled anything yet." />
            )}
          </Card>

          {isViewer ? (
            <Card className="flex flex-col gap-3 p-4">
              <SectionHeader title="Opportunities" icon="briefcase" action={
                <Link href="/explore/opportunities" className="text-2xs text-muted underline hover:text-ink">All opportunities</Link>
              } />
              {(opportunities as any).items.length ? (opportunities as any).items.map((opportunity: any) => (
                <ContentCard
                  key={opportunity.id}
                  href={ROUTES.opportunity(opportunity.id)}
                  title={opportunity.title}
                  description={opportunity.description}
                  icon="briefcase"
                  official={opportunity.source === 'official'}
                  badges={[{ label: opportunity.source === 'official' ? 'Verified source' : 'Community submitted', tone: 'neutral' }]}
                  meta={[opportunity.organization, opportunity.deadline ? `Deadline ${formatDate(opportunity.deadline)}` : null]}
                />
              )) : (
                <EmptyState icon="briefcase" title="No linked opportunities" description="Published opportunities linked to this club will appear here." />
              )}
            </Card>
          ) : null}
        </div>

        <aside className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3 p-4">
            <h2 className="text-sm font-semibold">Club facts</h2>
            <dl className="flex flex-col gap-2 text-2xs">
              <div className="flex items-start justify-between gap-3"><dt className="text-muted">Category</dt><dd className="text-right font-medium">{club.club_category || 'Uncategorised'}</dd></div>
              <div className="flex items-start justify-between gap-3"><dt className="text-muted">Organization type</dt><dd className="text-right font-medium">{CLUB_ORGANIZATION_TYPE_LABELS[club.organization_type] || 'Not recorded'}</dd></div>
              <div className="flex items-start justify-between gap-3"><dt className="text-muted">Members</dt><dd className="text-right font-medium">{club.member_count ?? 'Not available'}</dd></div>
              <div className="flex items-start justify-between gap-3"><dt className="text-muted">Verification</dt><dd className="text-right font-medium">{club.verification_status === 'source_checked' ? 'Source checked' : 'Details pending'}</dd></div>
              <div className="flex items-start justify-between gap-3"><dt className="text-muted">Campus+ review</dt><dd className="text-right font-medium">{club.is_official ? 'Reviewed' : 'Not yet reviewed'}</dd></div>
              <div className="flex items-start justify-between gap-3"><dt className="text-muted">Joining</dt><dd className="text-right font-medium">{club.admin_assigned ? (club.join_policy === 'open' ? 'Open' : 'Approval needed') : 'Administrator pending'}</dd></div>
            </dl>
          </Card>

          {isViewer ? (
            <Card className="flex flex-col gap-3 p-4">
              <h2 className="text-sm font-semibold">Recent activity</h2>
              {activity.length ? (
                <ul className="flex flex-col gap-2.5">
                  {activity.map((entry) => (
                    <li key={entry.key} className="flex items-start gap-2 text-[0.8125rem]">
                      <Icon name={entry.icon} size={14} className="mt-0.5 shrink-0 text-muted" />
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug">{entry.text}</span>
                        <span className="mt-0.5 block text-2xs text-muted-soft">{relativeTime(entry.at)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[0.8125rem] text-muted">Nothing has happened here yet.</p>
              )}
              {(events as any[])[0] ? (
                <p className="flex items-start gap-2 border-t border-line pt-2.5 text-[0.8125rem]">
                  <Icon name="calendar" size={14} className="mt-0.5 shrink-0 text-muted" />
                  <span>
                    Next event: <a href={ROUTES.event((events as any[])[0].id)} className="underline">{(events as any[])[0].title}</a>
                    <span className="mt-0.5 block text-2xs text-muted-soft">{formatDate((events as any[])[0].starts_on)}</span>
                  </span>
                </p>
              ) : null}
            </Card>
          ) : null}

          {isViewer ? (
            <Card className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Members</h2>
                <span className="text-2xs text-muted">{club.member_count}</span>
              </div>
              {canManage ? (
                <ClubMembersPanel clubId={club.id} members={members as any[]} isOwner={isOwner} currentUserId={profileId} />
              ) : (
                <ul className="flex flex-col gap-2">
                  {(members as any[]).slice(0, 10).map((member) => (
                    <li key={member.user_id}>
                      <IdentityLine
                        username={member.username}
                        displayName={member.display_name}
                        isStaff={member.is_staff}
                        size="sm"
                        badge={
                          <>
                            {member.role !== 'member' ? <Badge tone="accent">{member.role}</Badge> : null}
                            {member.is_staff ? <StaffDot label="Campus+ staff" /> : null}
                          </>
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
              {owner && owner.user_id !== profileId ? (
                <MessageButton profileId={owner.user_id} label="Message the club lead" variant="secondary" />
              ) : null}
              {(members as any[]).length > 10 && !canManage ? (
                <p className="text-2xs text-muted">{(club.member_count ?? 0) - 10} more members</p>
              ) : null}
            </Card>
          ) : null}
        </aside>
      </div>
      {publiclyListed ? (
        <section className="flex flex-col gap-3" aria-label="Related clubs">
          <SectionHeader title="You might also like" description="Clubs with a matching category or organization type." />
          {(recommendations as any[]).length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(recommendations as any[]).map((item) => <ClubCard key={item.slug} club={item} />)}
            </div>
          ) : (
            <p className="text-2xs text-muted">No related public clubs found yet.</p>
          )}
          <a href={ROUTES.clubs} className="text-2xs text-muted underline hover:text-ink">Explore all clubs</a>
        </section>
      ) : null}
    </div>
  );
}
