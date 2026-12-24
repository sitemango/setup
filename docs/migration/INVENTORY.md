# Campus+ — Migration Inventory (Phase 0)

Generated: 2026-12-24 · Source: `main` @ `597ecb21f18a2c43a6140dc2bc92ac58a009ad13`
Branch: `migration/tanstack-start` (work branch in this session: `arena/15ec751e-setup`)

This inventory was built from the **source code**, not from documentation. Where the
docs disagreed with code (e.g. `docs/ARCHITECTURE.md` still describes `/` as a
login redirect, while `app/page.js` now renders the public landing page for
signed-out visitors), the code is authoritative and the discrepancy is noted.

Status key for the *new location* column:
`mapped` = new file exists in the TanStack Start tree · `in-progress` · `pending` ·
`n/a (unchanged)` = file carried over without framework changes.

---

## 1. Application routes (HTML pages)

All Next.js route groups: `(shell)` wraps everything under the shared frame;
`(app)` = authenticated surface; `(public)` = signed-out discovery. In the new
tree these become route-group folders of the same names — TanStack Router treats
parenthesized folders as non-segmented, matching Next's behavior.

### 1.1 Top-level public / standalone

| Route | Next source | Access | Notes |
| --- | --- | --- | --- |
| `/` | `app/page.js` | public; → `/home` if signed in | Renders `PlatformPage` landing (public-landing/*); JSON-LD WebSite; noscript CSS fallback; per-visitor `force-dynamic` |
| `/login` | `app/login/page.js` | public | Google sign-in (`startGoogleSignIn`), independent-notice, legal/rules links |
| `/login/verify` | `app/login/verify/page.js` | public | Legacy OTP step; 307 → `/login?notice=google` (proxy + page both) |
| `/setup` | `app/setup/page.js` | public | Missing-configuration explainer (boots without Supabase) |
| `/onboarding` | `app/onboarding/page.js` | protected (may be incomplete) | `completeOnboarding` action; username claim via `complete_profile()` |
| `/account-status` | `app/account-status/page.js` | protected, `allowInactive` | Suspension/ban/deactivation notice with reason |
| `/legal` | `app/legal/page.js` | public | Rights-holder contact (`NEXT_PUBLIC_LEGAL_CONTACT_EMAIL`) |
| `/rules` | `app/rules/page.js` | public | Student rules |
| `/guide` | `app/guide/page.js` | public | **Retired**: page body is `redirect('/')` only |
| `/guide/intro-preview` | `app/guide/intro-preview/page.js` | dev-only preview | |
| `/map` | `app/(shell)/map/page.js` + `layout.js` | public | Campus map (three.js map scene, building directory) |
| `/wrapped` | `app/wrapped/page.js` | public | "Wrapped" share page (custom CSS, OG image sibling) |
| `/wrapped/opengraph-image` | `app/wrapped/opengraph-image.js` | public | OG image via `next/og` → becomes a server handler returning PNG (sharp) |
| `/home-preview` | `app/home-preview/page.js` | dev-only (404 in prod) | Sample Home for local review |
| `/event-form-preview` | `app/event-form-preview/page.js` | dev-only | |
| `/explore-preview` | `app/explore-preview/page.js` | dev-only | |
| `/onboarding-preview` | `app/onboarding-preview/page.js` | dev-only | |
| `/legal`… robots/sitemap | `app/robots.js`, `app/sitemap.js`, `app/manifest.js` | public | text/JSON generators |
| not-found | `app/not-found.js` | — | `RetroErrorPage` 404 |
| error | `app/error.js` | — | `RetroErrorPage` error boundary |
| icons | `app/icon.png`, `app/apple-icon.png` | static | copied to `public/` |

### 1.2 Public discovery (no session)

| Route | Next source | Notes |
| --- | --- | --- |
| `/clubs` | `app/(shell)/(public)/clubs/page.js` | Public club directory |
| `/clubs/[id]` | `app/(shell)/(public)/clubs/[id]/page.js` | 308 → `/c/<slug>` |
| `/c/[slug]` | `app/(shell)/(public)/c/[slug]/page.js` | Canonical public club profile |
| `/campus/clubs` | `app/(shell)/(public)/campus/clubs/page.js` | 307 → `/clubs` |
| `/campus/clubs/[id]` | `app/(shell)/(public)/campus/clubs/[id]/page.js` | 308 → `/c/<slug>` |
| `/campus/events` | `app/(shell)/(public)/campus/events/page.js` + `layout.js`, `loading.js` | Public event list |
| `/campus/events/[id]` | `app/(shell)/(public)/campus/events/[id]/page.js` | Published event public detail |
| `/timetable` | `app/timetable/page.js` + `layout.js` | Public index (static) |
| `/timetable/[division]` | `app/timetable/[division]/page.js` + `not-found.js` | A–R (18 divisions), public, static data, `Asia/Kolkata` day resolution, offline provider, installable |
| `/timetable/fa-ii` | `app/timetable/fa-ii/page.js` | 307 → `/timetable/sa` |
| `/timetable/sa` | `app/timetable/sa/page.js` | Special (SA) timetable |
| `/timetable/offline` | `app/timetable/offline/page.js` | Offline shell document |
| `/timetable/manifest/[division]` | `app/timetable/manifest/[division]/route.js` | 18 static manifests (per-batch web app) |
| `/timetable/icon.png`, `/timetable/apple-icon.png` | static | |
| `/community/[slug]` | `app/community/[slug]/page.js` | 307 → `/communities/[slug]` alias |

### 1.3 Authenticated surface — `(shell)/(app)`

| Route | Next source | Data layer / actions used |
| --- | --- | --- |
| `/home` | `(app)/home/page.js` + `layout.js`, `loading.js` | Shell SSR (unread counts); `HomeFeedClient` → `GET/POST /api/home/feed`; `HomeFeatureTiles`, `HomePulse` |
| `/explore` | `(app)/explore/page.js` + `loading.js` | `trending_posts` RPC, `global_search` via `/api/search` |
| `/explore/resources` | `(app)/explore/resources/page.js` + `loading.js` | `official_resources` |
| `/explore/resources/[id]` | `(app)/explore/resources/[id]/page.js` | |
| `/explore/resources/new` | `(app)/explore/resources/new/page.js` | `submitResource` |
| `/explore/opportunities` | `(app)/explore/opportunities/page.js` + `loading.js` | `opportunities` |
| `/explore/opportunities/[id]` | `(app)/explore/opportunities/[id]/page.js` | |
| `/explore/opportunities/new` | `(app)/explore/opportunities/new/page.js` | `submitOpportunity` |
| `/explore/projects` | `(app)/explore/projects/page.js` + `loading.js` | `projects` |
| `/explore/projects/[id]` | `(app)/explore/projects/[id]/page.js` | |
| `/explore/projects/[id]/edit` | `(app)/explore/projects/[id]/edit/page.js` | `createProject`/update |
| `/explore/projects/new` | `(app)/explore/projects/new/page.js` | `createProject` |
| `/explore/collections/[subject]` | `(app)/explore/collections/[subject]/page.js` | subject collections |
| `/market` | `(app)/market/page.js` + `loading.js` | `marketplace_listings`, deals, categories |
| `/market/new` | `(app)/market/new/page.js` | `createListing` |
| `/market/listing/[id]` | `(app)/market/listing/[id]/page.js` + `loading.js` | `updateListing`, `setListingStatus`, `deleteListing`, `expressInterest`, `markListingSold`, `rateCounterparty` |
| `/market/listing/[id]/edit` | `(app)/market/listing/[id]/edit/page.js` | |
| `/market/gigs/[id]` | `(app)/market/gigs/[id]/page.js` + `loading.js` | cross-link to gig detail |
| `/gigs` | `(app)/gigs/page.js` + `layout.js`, `loading.js` | `gigs` |
| `/gigs/new` | `(app)/gigs/new/page.js` | `createGig` |
| `/gigs/[id]` | `(app)/gigs/[id]/page.js` | `applyToGig`, `decideGigApplication`, … |
| `/gigs/[id]/edit` | `(app)/gigs/[id]/edit/page.js` | `updateGig`, `setGigState`, `closeGig`, `deleteGig` |
| `/clubs` | `(app)/clubs/page.js` + `layout.js`, `loading.js` | club directory (authenticated view), `createClub` |
| `/clubs/new` | `(app)/clubs/new/page.js` | |
| `/clubs/request` | `(app)/clubs/request/page.js` | `submitClubRequest`, `withdrawClubRequest` |
| `/clubs/[id]` | `(app)/clubs/[id]/page.js` | `updateClub`, membership |
| `/clubs/[id]/edit` | `(app)/clubs/[id]/edit/page.js` | |
| `/clubs/[id]/manage` | `(app)/clubs/[id]/manage/page.js` | `approveClubRequest`, `assignClubAdmin`, members panel |
| `/communities` | `(app)/communities/page.js` + `loading.js` | `communities` |
| `/communities/new` | `(app)/communities/new/page.js` | `createCommunity` |
| `/communities/[slug]` | `(app)/communities/[slug]/page.js` + `loading.js` | `joinCommunity`, `leaveCommunity`, `decideJoinRequest`, `openCommunityChat` |
| `/communities/[slug]/manage` | `(app)/communities/[slug]/manage/page.js` | `setCommunityMemberRole`, `removeCommunityMember`, `updateCommunity` |
| `/campus` | `(app)/campus/page.js` + `layout.js`, `loading.js` | Campus hub (tiles → modules) |
| `/campus/events` + child routes | `(app)/campus/events/*` | new, `[id]`, `[id]/dashboard`, `[id]/check-in` (camera permission), `[id]/edit`, `[id]/payments` (Razorpay), `[id]/registrations`, `[id]/referrals`, `[id]/passes/[ticket]` (+ `pass.css`) |
| `/campus/housing` + `[id]` + `new` + `[id]/edit` | `(app)/campus/housing/*` | `createHousingPost`, `saveCampusContent` |
| `/campus/lost-found` + `[id]` + `new` + `[id]/edit` | `(app)/campus/lost-found/*` | `createLostFound`, `resolveLostFound` |
| `/campus/noticeboard` + `[id]` + `archive` + `manage` + `new` + `[id]/edit` | `(app)/campus/noticeboard/*` | `saveNotice`, `deleteNotice`, archive |
| `/campus/rides` + `[id]` + `new` + `[id]/edit` | `(app)/campus/rides/*` | `createRidePost` |
| `/campus/study` + `[id]` + `new` | `(app)/campus/study/*` + `loading.js` | `createStudyPost`, `closeStudyPost`, `reopenStudyPost` |
| `/campus/teams` + `[id]` + `new` + `[id]/edit` | `(app)/campus/teams/*` | `createTeamPost`, `requestTeam`, `decideTeamRequest`, `inviteTeamMember`, `respondTeamInvitation`, `removeTeamMember`, `withdrawTeamRequest` |
| `/campus/utilities` | `(app)/campus/utilities/page.js` | utilities index |
| `/chat` | `(app)/chat/page.js` + `loading.js` | conversation list, `startConversation` |
| `/chat/[id]` | `(app)/chat/[id]/page.js` + `loading.js` | `ChatThread`, realtime `conversation:<uuid>` broadcast, `sendMessage`, `markConversationRead`, `toggleMuteConversation`, `editMessage`, `deleteMessage` |
| `/notifications` | `(app)/notifications/page.js` + `loading.js` | `markNotificationRead`, `markAllNotificationsRead`, `clearNotification` |
| `/profile` | `(app)/profile/page.js` + `loading.js` | `updateProfile`, `changeUsername`, `deactivateAccount`, `reactivateAccount`, `saveProfileAchievement` |
| `/profile/achievements/new` | `(app)/profile/achievements/new/page.js` | |
| `/profile/achievements/[id]/edit` | `(app)/profile/achievements/[id]/edit/page.js` | `moderateProfileAchievement` (staff) |
| `/settings` | `(app)/settings/page.js` + `loading.js` | theme, blocked users (`blockProfile`/`unblockProfile`), reminder preferences (`setClassReminderPreference`, `savePushSubscription`), account |
| `/user/[username]` | `(app)/user/[username]/page.js` + `loading.js` | public profile of another student; `setFollowing`, `FollowButton` |
| `/post/[id]` | `(app)/post/[id]/page.js` + `loading.js`, `not-found.js` | post permalink; comments, reactions, report |
| `/moderator` | `(app)/moderator/page.js` + `loading.js` | staff gate; report queue, marketplace queue, Random reports, moderation history (`moderateContent`, `resolveReport`, `assignReport`, `moderateListing`, `reviewRandomReport`) |
| `/admin` | `(app)/admin/page.js` + `loading.js` | staff gate; users/roles/permissions/flags/settings/audit/backups/storage (`grantRole`, `revokeRole`, `setAccountStatus`, `setPlatformSetting`, `setFeatureFlag`, `setUploadPermission`, `setVisitorPermissions`, `setRolePermission`, backup actions) |

### 1.4 Legacy redirects (proxy-level, must survive)

| From | To | Mechanism |
| --- | --- | --- |
| `/login/verify` | `/login?notice=google` | proxy 307 (+ page fallback) |
| `/explore/team-finder`, `/explore/teamfinder`, `/explore/teams` | `/campus/teams` | proxy 307 |
| `/explore/lost-found` | `/campus/lost-found` | proxy 307 |
| `/clubs/<uuid>` | `/c/<slug>` (308) | page-level |
| `/campus/clubs/<uuid>` | `/c/<slug>` (308) | page-level |
| `/campus/clubs` | `/clubs` (307) | page-level |
| `/community/<slug>` | `/communities/<slug>` (307) | page-level |
| `/timetable/fa-ii` | `/timetable/sa` (307) | page-level |
| signed-in `/` or `/login` | `/home` (307, no-store) | proxy |
| signed-out known-protected route | `/login?next=<path>` (307) | proxy |

---

## 2. Layouts

| Next source | Role | New location |
| --- | --- | --- |
| `app/layout.js` | Root: `globals.css`, 3 `next/font/local` faces (Geist var, Instrument Serif, Geist Mono), `ThemeChrome`, `BackgroundBeams`, `LandingIntro`, Vercel Analytics + Speed Insights (gated by `shouldUseVercelTelemetry()`), `EarlyDocumentScripts`, metadata (title template, noindex default), viewport | `src/routes/__root.tsx` (html/body/head) + fonts as `@font-face` CSS in `globals.css`/`fonts.css` |
| `app/(shell)/layout.js` | `OptionalAppFrame` (shared ancestor across app/public/map) | `src/routes/(shell)/layout.tsx` |
| `app/(shell)/(app)/layout.js` | `AuthenticatedAppFrame`: `requireUser()`, actor resolution, unread counts, `AppShell` (Sidebar/BottomNav), `MessagingProvider`, `LiveFeedProvider`, `UnreadNotificationsProvider` | `src/routes/(shell)/(app)/layout.tsx` with loader |
| `app/(shell)/(public)/layout.js` | Public discovery frame | `src/routes/(shell)/(public)/layout.tsx` |
| `app/(shell)/(app)/campus/events/layout.js`, `clubs/layout.js`, `gigs/layout.js`, `home/layout.js` | Section chrome | same-shaped route layouts |
| `app/(shell)/map/layout.js` | Map frame | `src/routes/(shell)/map/layout.tsx` |
| `app/login/layout.js` | Plain sign-in frame + font | `src/routes/login/layout.tsx` |
| `app/timetable/layout.js` | Timetable frame (public) | `src/routes/timetable/layout.tsx` |
| `app/home-preview/layout.js`, `app/guide/layout.js` | Preview/guide frames | mirrored |
| `app/(shell)/(app)/* /loading.js`, `app/(shell)/…` | Loading fallbacks | route `pendingComponent` |
| `app/(shell)/(app)/post/[id]/not-found.js`, `app/timetable/[division]/not-found.js`, `app/not-found.js`, `app/error.js` | Error boundaries | route `notFoundComponent` / root `errorComponent` |

---

## 3. Server components (pages that read data server-side)

Every page in §1 that is not a pure client wrapper. They follow one pattern:
`requireUser()`/`getCurrentUser()` → `lib/data/*` → render presentational components.
In the new architecture the same body moves into the route **loader** (data + gate)
and the `Component` (render), unchanged where possible.

Full list = every `app/**/page.js` + `app/{robots,sitemap,manifest}.js` +
`app/wrapped/opengraph-image.js` (41 pages read Supabase server-side via
`lib/data/*`: feed, home-feed, profiles, messaging, campus, marketplace,
moderation, admin, clubs, backup, public projections).

Special server-only behaviors that must be preserved:

- `app/page.js` — per-visitor dynamic (never shared-cached).
- `app/(shell)/(app)/home/page.js` — shell SSR without waiting for feed; feed is client-loaded (no personalized data in shared cache).
- `app/timetable/[division]` — static data, zero upstream reads, `Asia/Kolkata` day.
- `app/manifest.js`, `app/robots.js`, `app/sitemap.js` — text generators (sitemap only from published public records).
- `app/wrapped/opengraph-image.js` — image generation (`next/og` → sharp PNG server handler).

---

## 4. Client components (`"use client"`)

240 files in `components/`. Domains:

| Domain | Files (representative) |
| --- | --- |
| atmosphere | `BackgroundBeams`, `GhostScene`, `NightSky`, `ParallaxStars`, `createGhostScene`, `webgl`, `DepthField` (Three.js, capability-gated) |
| auth | `LoginForm`, `OnboardingForm`, `OnboardingIntro`, `SignInLink`, `SignOutButton`, `GuestActionPrompt`, `VisitorNotice` |
| layout | `AppShell`, `AuthenticatedAppFrame`, `OptionalAppFrame`, `PublicFrame`, `PublicShell`, `ShellFrame`, `ShellHeader`, `ShellSearch`, `Sidebar`, `BottomNav`, `MobileMenu`, `CreateMenu`, `AccountMenu`, `ThemeChrome`, `ThemeToggle`, `GalacticIntro`, `EarlyDocumentScripts`, `LiveFeedProvider`, `MessagingProvider`, `UnreadNotificationsProvider`, `MessageUnreadBadge`, `GooeyNav`, `OptionWheel` |
| home | `HomeFeedClient`, `HomeComposer`, `HomeFeedNavigation`, `SavedFeed`, `FollowingFeed`, `StreamItem`, `HomeRail`, `HomePulse`, `HomeFeatureTiles`, `AnimatedStat`, `EventCountdown`, `HandWave`, `IslandMotion`, `homeFeedCache`, carousel/* |
| posts | `PostCard`, `PostComposer`, `PostActions`, `PostTextEditor`, `PostAttachments`, `CommentThread`, `CommentComposer`, `CommentActions`, `ReactionBar`, `SavePostButton`, `PollBlock`, `DraftAttachments`, `richText`, `saved-posts` |
| chat | `ChatThread`, `ConversationList`, `ConversationActions`, `NewConversation` |
| clubs | `ClubCard`, `ClubHeroIdentity`, `ClubJoinRequestsPanel`, `ClubLogo`, `ClubManageNavigation`, `ClubMemberPreview`, `ClubMembersPanel`, `ClubMonogram`, `ClubRequestPanels`, `ClubSettingsForm` |
| communities | `CommunityActions` |
| campus | `EventCalendar`, `EventGallery`, `EventSubmissionActions`, `GigGallery`, `HousingGallery`, `LostFoundGallery`, `NoticeArchive`, `NoticeDelete`, `NoticeForm`, `NoticeGallery`, `OwnBoardActions`, `PostActionsRow`, `ProjectGallery`, `RideGallery`, `RsvpForm`, `SpaceGallery`, `TeamGallery`, `TeamRequests`, `AchievementGallery`, `eventMeta` |
| events | `EventAccess`, `EventCheckIn`, `EventPassPrinter`, `EventQuestionsEditor`, `EventUserPicker`, `GhostTicketForm`, `TicketCountdown`, `TicketPayment`, `TicketPriceCard`, `TicketRegistration(Form/Summary)` |
| explore | `CampusDiscovery`, `ClubCardSwap` |
| filters/forms/content/discovery | `FilterDisclosure`, `ActionForm`, `ContentCard`, `ExternalLink`, `LinkifiedText`, `RichTextLink`, `Countdown`, `SocialImage` |
| gigs | `GigActions`, `GigCard` |
| guide | `GuideMarks`, `GuidePage`, `GuideSeenMarker`, `GuideWelcomeStrip` |
| identity/install/brand | `IdentityLine`, `HomeInstallCard`, `Brand`, `IndependenceNotice` |
| map | `BuildingDirectory`, `BuildingInformation`, `CampusFeatureCards`, `CampusMap`, `CampusMapDashboard`, `MapControls`, `MapTopNav` |
| marketplace | `ListingActions`, `MarketPlaceholder`, `MarketplaceGallery` |
| media | `DeferredGifPicker`, `EventQr`, `GifAttachment`, `GifPicker` (KLIPY) |
| moderation/admin | `ModerationPanels`, `AdminPanels`, `BackupPanels`, `StorageHealth` |
| navigation | `NavigationHelp`, `NavigationTour` |
| notifications | `NotificationList` |
| profile | `AchievementControls`, `AchievementForm`, `FollowButton`, `ProfileAchievements`, `ProfileActions`, profile-card/* |
| public-landing | `PlatformPage` + `components/*` (AppScreens, BrandMark, CinematicPhoto, CursorTrail, DeviceFrames, EditorialCarousel, Icon, Photo, PointerLayer, PrototypeShot, ScreenStatusBar, ScrubText, ShowcaseNav, TimetablePreview, TourHud), `sections/*` (Academic, Closing, Community, …), `motion/*`, `data.js` |
| timetable | `TimetableLive`, `TimetableOfflineProvider`, day tabs, install pill (see `components/timetable/*`) |
| ui | Button, Field, Card, Notice, EmptyState, dialog primitives, etc. |

**Next.js dependencies inside components (conversion surface):**
`next/link` × 82 · `next/navigation` (useRouter ×9, usePathname ×9, useSearchParams ×1, useServerInsertedHTML ×1) · `next/image` × 2 · `next/dynamic` × 2.
Server-only `next/*` usage (redirect/notFound/revalidate) lives in `lib/` and `app/`, not in components.

---

## 5. Server actions (`'use server'`) → TanStack Start server functions

138 functions in 22 modules under `lib/actions/` (full list per module):

| Module | Functions |
| --- | --- |
| `achievements` | saveProfileAchievement, deleteProfileAchievement, moderateProfileAchievement |
| `admin` | grantRole, revokeRole, setAccountStatus, setPlatformSetting, setFeatureFlag, setUploadPermission, setVisitorPermissions, setRolePermission |
| `auth` | startGoogleSignIn, endSession, completeOnboarding |
| `backup` | requestManualBackup, processBackupNow, retryBackupBatch, disconnectDriveBackup |
| `campus-board` | updateOwnCampusBoard, deleteOwnCampusBoard |
| `campus` | createLostFound, resolveLostFound, createHousingPost, createRidePost, createTeamPost, createStudyPost, closeStudyPost, reopenStudyPost, createProject, submitResource, setRsvp, submitOpportunity, saveCampusContent, saveEvent, saveEventDetails, submitEvent, publishEventSubmission, rejectEventSubmission, withdrawEventSubmission, saveNotice, requestTeam, withdrawTeamRequest, decideTeamRequest, deleteNotice, inviteTeamMember, respondTeamInvitation, removeTeamMember |
| `club-requests` | submitClubRequest, withdrawClubRequest, approveClubRequest, rejectClubRequest, assignClubAdmin |
| `communities` | createCommunity, joinCommunity, leaveCommunity, decideJoinRequest, openCommunityChat, createClub, updateClub, setCommunityMemberRole, removeCommunityMember, updateCommunity |
| `event-access` | setEventRsvpAccess, setEventPermission, manageEventRsvp, searchEventPermissionUsers, setEventPermissionById |
| `event-checkin` | checkInEventTicket |
| `event-payments` | beginEventPayment, verifyEventPayment, markPaymentReviewed |
| `event-referrals` | saveEventReferral |
| `event-tickets` | saveTicketSettings, saveEventQuestions, registerEventTicket, updateTicketAnswers, cancelEventTicket, saveExternalTicketEligibility, previewTicketPrice, saveEventFormLayout |
| `follows` | setFollowing |
| `marketplace` | createListing, updateListing, setListingStatus, deleteListing, expressInterest, markListingSold, rateCounterparty, createGig, updateGig, setGigState, closeGig, deleteGig, applyToGig, withdrawGigApplication, decideGigApplication |
| `messaging` | startConversation, sendMessage, editMessage, deleteMessage, markConversationRead, toggleMuteConversation |
| `moderation` | moderateContent, resolveReport, assignReport, moderateListing, reviewRandomReport |
| `notifications` | markNotificationRead, markAllNotificationsRead, clearNotification |
| `profile` | updateProfile, changeUsername, blockProfile, unblockProfile, deactivateAccount, reactivateAccount |
| `random` | joinRandomQueue, leaveRandomQueue, randomQueueState, randomSessionState, sendRandomMessage, endRandomSession, reportRandomSession, blockRandomPartner |
| `reminders` | setClassReminderPreference, savePushSubscription, removePushSubscription |
| `social` | createPost, editPostText, deletePost, restorePost, createComment, deleteComment, toggleReaction, votePoll, reportContent |

Uniform contract (preserved): `getActiveUser()` → `can(actor, perm)` → `validate(payload, schema)` → `supabase.rpc(...)` / RLS-scoped write → `{ ok, error, details }`; `fromPostgresError` mapping; `consume_rate_limit()` buckets; `notify()` side effects; `revalidatePath/revalidateTag` after successful writes (replaced by router invalidation — see ARCHITECTURE.md §5).

Also `'use server'`: `lib/forms.js` (form helpers), `lib/backup/admin-run.js`.

---

## 6. API endpoints (route handlers)

47 route handlers under `app/api/**`. New architecture: TanStack Start server
route handlers (same paths, same JSON contracts).

| Endpoint | Methods | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/search` | GET | session | `global_search()` 11 scopes, relative URLs |
| `/api/giphy/search` | GET | session | Legacy GIPHY proxy (key server-side) |
| `/api/home/feed` | GET, POST | session | Feed page (`campus_feed()`), reconcile visibility |
| `/api/messages/sync` | POST | session | Message sync for open conversations |
| `/api/notifications/unread-count` | GET | session | Badge count |
| `/api/timetable/[division]` | GET | **public** | Offline snapshot (validated JSON) |
| `/api/dev/session` | GET/POST | dev-only | Fixture sign-in (404 unless dev + `NEXT_PUBLIC_LOCAL_PREVIEW=1`) |
| `/api/events/[id]/participants/export` | GET | event staff | CSV export |
| `/api/payments/razorpay/webhook` | POST | webhook secret | Razorpay TEST-mode events |
| `/api/push/vapid-public-key` | GET | public | Web Push public key |
| `/api/reminders/schedule` | POST | `CRON_SECRET` | Schedule class reminders |
| `/api/reminders/dispatch` | POST | `CRON_SECRET` | Dispatch Web Push |
| `/api/reminders/me` | GET | session | My reminder state |
| `/api/public/club-image/[slug]` | GET | public | Club media projection |
| `/api/public/club-logo/[slug]` | GET | public | |
| `/api/public/event-calendar/[id]` | GET | public | Event ICS/calendar |
| `/api/public/event-image/[id]` | GET | public | Event media projection |
| `/api/storage/{kind}/[id]` (14 kinds) | GET, POST, DELETE | session | Attachment upload/list/delete via gateway (`CAMPUS_*_ATTACHMENTS_ENABLED` flags): achievement, event, gig, housing, lost-found, marketplace, notice, project, ride, space, team, posts, post-drafts |
| `/api/storage/{kind}/[id]/[file]` | GET | per policy | File delivery |
| `/api/storage/health` | GET | session | Storage health |
| `/api/storage/reconcile` | GET/POST | session / cron | Orphan reconciliation |
| `/api/storage/post-upload-availability` | GET | session | Upload availability |
| `/api/storage/profile-photo` , `/[username]` | GET, POST | session / public read | Profile photo |
| `/api/backup/worker` | POST | `CRON_SECRET` | Outbox drain (Drive) |
| `/api/backup/snapshot` | POST | `CRON_SECRET` | Full snapshot |
| `/api/backup/drive/connect` | GET | `manage_backups` | Drive OAuth start |
| `/api/backup/drive/callback` | GET | OAuth state | Drive OAuth callback |

---

## 7. Database access (`lib/data/*`, read-only, RLS-scoped)

| Module | Responsibility |
| --- | --- |
| `feed.js` | `campus_feed()` page, posts, comments hydration, `getTrendingPosts` |
| `home-feed.js` | `getCampusFeedWithFollowState` |
| `profiles.js` | public/own profile, directory |
| `messaging.js` | conversations, messages, Seen reads |
| `campus.js` | events, notices, communities, L&F, housing, rides, teams, study, resources, opportunities, projects, utilities |
| `clubs.js` | club directory/lookup |
| `community-page.js` | community page projection |
| `marketplace.js` | listings, gigs, deals, categories |
| `moderation.js` | report queues, history, counts |
| `admin.js` | users, roles, permissions, settings, flags, audit, counters |
| `backup.js` | backup status (aggregates only) |
| `public.js` / `public-cache.js` / `public-columns.js` / `public-tags.js` | cached public projections (clubs/events) with tags |

Client-safe (no `server-only`): `lib/timetable/*` (batch, meta, schedule, offline-store, sw-policy), `lib/validation/*`, `lib/permissions/authorization.js` (can/toActor — used in server; pure), `lib/klipy/*` (browser), `lib/media/*`, `lib/timetable/offline-install.js`.

---

## 8. Authentication operations

| Operation | Location |
| --- | --- |
| Session refresh on every request | `proxy.js` (`@supabase/ssr` cookie get/set, `getClaims()`) → new: root route loader + router middleware |
| Google OAuth start | `lib/auth/sign-in.js` + `startGoogleSignIn` action (PKCE, verifier cookie) |
| OAuth callback (session mint) | `app/auth/callback/route.js` → new: `/auth/callback` server route handler |
| Institutional/external classification | DB provisioning trigger (`classify_institutional_email()`), read back in callback — **unchanged, database-authoritative** |
| Sign-out | `endSession` action + `SignOutButton` |
| Account gate (login/status/onboarding) | `lib/auth/session.js` `requireUser()` → new: loader + client middleware |
| Visitor notice (once per sign-in) | `lib/auth/visitor-notice.js` |
| Return-to (`?next=`) | `lib/auth/return-to.js` |
| Dev fixture sign-in | `app/api/dev/session/route.js` (dev-only) |
| Account status page | `/account-status` |

---

## 9. Realtime subscriptions

Single mechanism: **Supabase Realtime private broadcast** (no presence, no typing).

| Channel | Topic | Authorization |
| --- | --- | --- |
| Conversations | `conversation:<uuid>` | RLS on `realtime.messages` (membership) |
| Random sessions | `random:<uuid>` | RLS policies → `can_access_own_random_session` (service-role-only 2-arg variant) |

Client owners: `components/layout/MessagingProvider.js` (conversations + seen receipts),
`components/chat/ChatThread.js`, random session UI in chat, `LiveFeedProvider.js`
(feed reconciliation events + 20 s gap fallback). Authorization module:
`lib/realtime/authorization.js`. Cleanup/reconnect/visibility/dedup rules stay as-is.

Intentional polling (preserved, not removed): Random queue state every 4 s
(`randomQueueState`), `LiveFeedProvider` 20 s gap recovery only when channel not live.

---

## 10. Scheduled jobs

| Job | Trigger | Protection |
| --- | --- | --- |
| `/api/backup/worker` (incremental outbox drain) | Vercel cron `0 1 * * *` (vercel.json) | `CRON_SECRET` bearer |
| `/api/backup/snapshot` (full snapshot) | Vercel cron `0 2 * * *` | `CRON_SECRET` bearer |
| `/api/storage/reconcile` | Vercel cron `0 3 * * *` | `CRON_SECRET` bearer |
| `/api/reminders/schedule` | external/cron | `CRON_SECRET` |
| `/api/reminders/dispatch` | external/cron | `CRON_SECRET` |
| Admin manual queue processing | Admin → Backups (UI) | `manage_backups` permission, same run lease |

---

## 11. Service worker & offline

| Asset | Source | Notes |
| --- | --- | --- |
| `/timetable/sw.js` | bundled by `scripts/build-sw.mjs` from `lib/timetable/sw-entry.mjs` + `sw-policy.js`; checked by `sw:check` | `Service-Worker-Allowed: /`, `no-cache` header (next.config.mjs → new: server handler) |
| `/timetable/manifest/[division]` | 18 static manifests | per-batch install identity `campusplus-timetable-<letter>` |
| `/timetable/offline` | offline shell document | worker-cached |
| IndexedDB snapshots | `lib/timetable/offline-store.js` | one validated record per batch (never CacheStorage) |
| Install logic | `lib/timetable/offline-install.js` | save-first offer contract; `beforeinstallprompt` |
| Cache policy | `lib/timetable/sw-policy.js` | shared by browser, route handlers, worker bundle; must be regenerated for the new asset URL scheme |

---

## 12. External integrations

| Integration | How | Env |
| --- | --- | --- |
| Supabase (Postgres/Auth/Realtime/Storage) | `@supabase/ssr` + `@supabase/supabase-js` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (scripts/admin only) |
| Google OAuth (student sign-in) | Supabase Auth provider | dashboard-configured |
| KLIPY GIF picker | direct browser calls, public key | `NEXT_PUBLIC_KLIPY_APP_KEY` |
| GIPHY (legacy) | server proxy `/api/giphy/search` | `GIPHY_API_KEY`, `GIPHY_CLIENT_ID`, `GIPHY_CONTENT_RATING` |
| Google Drive (encrypted backups) | Drive-only OAuth client, outbox worker | `GOOGLE_DRIVE_CLIENT_ID/SECRET`, `BACKUP_ENCRYPTION_KEYS`, `BACKUP_ENCRYPTION_KEY_ID`, `BACKUP_DATABASE_URL`, `BACKUP_RESTORE_DATABASE_URL` |
| Web Push (class reminders) | `web-push` + VAPID | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |
| Razorpay (event tickets, TEST mode) | browser checkout + webhook | `RAZORPAY_TEST_KEY_ID/SECRET`, `RAZORPAY_TEST_WEBHOOK_SECRET` |
| Vercel Analytics + Speed Insights | `@vercel/analytics/next`, `@vercel/speed-insights/next` gated by `shouldUseVercelTelemetry()` | — |
| Google Apps Script (profile storage gateway, off) | `integrations/google-apps-script` | `GOOGLE_APPS_SCRIPT_URL`, `GOOGLE_APPS_SCRIPT_SHARED_SECRET` |
| pg (direct) | backup snapshot/restore scripts | `BACKUP_DATABASE_URL` |

---

## 13. Environment variables

See `.env.example` (complete, placeholder-only). Boundaries:

- **Browser (inlined):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_KLIPY_APP_KEY`, `NEXT_PUBLIC_PLATFORM_NAME`, `NEXT_PUBLIC_COLLEGE_NAME`, `NEXT_PUBLIC_LEGAL_CONTACT_EMAIL`, `NEXT_PUBLIC_TRENDING_WINDOW_HOURS`, `NEXT_PUBLIC_TRENDING_FULL_SCALE`, `NEXT_PUBLIC_LOCAL_PREVIEW` (dev)
- **Server-only:** `SUPABASE_SECRET_KEY`, `CAMPUS_ALLOWED_EMAIL_DOMAINS`, `GIPHY_*`, `GOOGLE_DRIVE_*`, `BACKUP_*`, `CRON_SECRET`/`BACKUP_CRON_SECRET`, `VAPID_*`, `GOOGLE_APPS_SCRIPT_*`, `RAZORPAY_TEST_*`, `CAMPUS_*_ENABLED` flags

`check:env` (scripts/check-env.mjs) must keep passing: no `YOUR_` placeholders,
no secret-looking value in any `NEXT_PUBLIC_*`, `.env.local` untracked.

**Framework note:** TanStack Start does not inline `NEXT_PUBLIC_*` at build time.
Public values reach the browser via the (already existing) client config module
`lib/config.js` (`supabasePublicConfig`), which is rendered into the document/
state by the root loader — the same values, same names, now delivered at request
time. `scripts/check-env.mjs` continues to guard names.

---

## 14. Security boundaries (must all survive)

1. RLS is the decision point; UI `can()` is the offer. (unchanged)
2. Session cookies only (`@supabase/ssr`); no localStorage sessions.
3. Session minted in exactly one place: OAuth callback (server-side PKCE exchange).
4. Account classification database-authoritative (`profile_private.account_type`).
5. No client-controlled role/account type/college membership.
6. Service-role key only in `lib/supabase/admin.js` + scripts; `server-only` import.
7. Two `NEXT_PUBLIC_*` secrets only (URL + publishable key) + KLIPY public key.
8. All writes: validate → authorize → rate-limit → RPC/RLS.
9. Raw Postgres errors never reach clients (`fromPostgresError`).
10. No `dangerouslySetInnerHTML`; external URLs `http(s)` only (`isSafeExternalUrl`).
11. Realtime private channels gated by policies on `realtime.messages`.
12. Backup outbox row images service-role only; encrypted credentials; no Drive call in student request path (`tests/backup-request-path.test.js`).
13. Cron endpoints protected by `CRON_SECRET` (never logged).
14. Response headers: nosniff, referrer-policy, permissions-policy, XFO DENY (prod), HSTS (prod), CSP (prod, report-only strict), check-in camera exception, `/home` noindex.
15. Suspended/banned/deactivated/deleted accounts → `/account-status`; `has_permission()` fails closed.
16. Random identity: server-side only; staff access audited via `view_random_sessions`.
17. Soft-delete moderation evidence; audit log written only from `SECURITY DEFINER` functions.

---

## 15. Tests (235 files in `tests/`)

Suites by purpose (representative names):

- **Architecture guards:** `spec.test.js` (no AI, no raw HTML, no presence, no secrets in browser, color literals), `backup-request-path.test.js`, `deployment-toolchain.test.js`, `entry-routing.test.js`, `bundle.test.js` (SQL bundle drift), `route-coverage`-style proxy-route tests
- **Authorization/permissions:** `blocks.test.js`, moderation maps, admin counts, role authority
- **Validation:** schema/primitive suites
- **Data-layer contracts:** `data-contract.test.js`, `data-query-counts.test.js`, `data-public-cache.test.js`, `community-page-waterfall.test.js`
- **Feature behaviors:** feed live state/pagination, poll vote state, messaging sync, random session, class reminders, event tickets/payments/referrals/check-in/concurrency, club logos/requests, notice archive, housing/L&F/ride/team/project/achievement attachments, storage health, SEO, contrast, depth-field, intro, guide, timetable offline/install, mobile interaction surfaces
- **Backup subsystem:** crypto, worker, snapshot, restore, retention, security, OAuth connect/navigation, Postgres target, admin UI states, admin-run
- **OAuth/auth:** `auth-oauth.test.js` (callback contract)
- **Rendering:** onboarding, guide, timetable selector, public landing (via vitest JSX transform)

Tests importing `next/*` (20 files) or app route files (20+ files) are converted
in Phase 8 with assertions preserved. Known pre-existing failures must be listed
separately in FINAL-REPORT (e.g. 3 database-audit findings: club-trigger PUBLIC
execute grants, `club_creation_requests` backup catalogue/capture trigger; 1
placeholder-hygiene grep; see `docs/performance/production-mobile-optimization.md` §16).

---

## 16. Styling & assets (carried over unchanged)

- `app/globals.css` (Tailwind v4 + design tokens: `#F8F7F4` canvas, `#171717` ink, `#737373` muted, `#E5E5E5` border, `#F97316` accent), `app/tokens.css`, `app/base.css`
- 32 component stylesheets in `app/styles/` (atmosphere, aurora, calendar, campus-map, command, controls, experience-pages, feedback, guide, header-glass, home, interactive, islands, liquid-glass, login, lumen, market-grid, navigation, night, onboarding, public-landing-*, sections, shell-frame, surfaces, timetable)
- CSS modules (few, co-located)
- `public/` (46 files: fonts Syne/SpaceGrotesk (subsetted), favicon set, og images, sw)
- `next/font/local` faces → `@font-face` declarations (Geist 400–700 woff2, Instrument Serif, Geist Mono) with `font-display: swap`, variables `--font-body/--font-display/--font-outlier`

---

## 17. Documentation & scripts (carried over, updated where framework-specific)

- `docs/*` (84 files) — product/security/deployment docs remain valid; `docs/ARCHITECTURE.md` gets a framework-migration addendum in `docs/migration/ARCHITECTURE.md`
- `supabase/migrations/` (101 files) + `supabase/bundle/campus-plus-schema.sql` — **untouched** (no schema change by framework migration)
- `scripts/` (90 files): env check, seed, role grant/list, SQL bundle build/check, SW build/check, offline check, feed checks, contrast audit, perf harness (`scripts/dev/perf/*`), backup worker/snapshot/restore, security verify, brand assets
- `.github/workflows/*` — CI updated for the new build/test chain
