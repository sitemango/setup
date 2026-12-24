#!/usr/bin/env node
/**
 * Route capture for the framework migration (migration/tanstack-start).
 *
 * Crawls every HTML route of the app in unauthenticated, authenticated
 * (student) and staff (admin/moderator) states, saving the server-rendered
 * HTML, the response status, the redirect target and a text projection.
 * The same script runs against the original Next.js build and the migrated
 * TanStack Start build, so the two evidence sets are directly comparable.
 *
 * This is a deterministic fixture backend (scripts/dev/perf/serve.mjs): the
 * data is seeded and stable. It is NOT a production test.
 *
 *   node scripts/dev/migration/capture-routes.mjs <baseUrl> <outDir> [label]
 *
 * Environment:
 *   NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY — fixture stub
 *   PERF_DATABASE_URL — direct Postgres URL of the fixture (harness.json)
 */

import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import pg from 'pg';
import { createServerClient } from '@supabase/ssr';

const BASE = process.argv[2] || 'http://127.0.0.1:3000';
const OUT = process.argv[3] || 'out';
const LABEL = process.argv[4] || 'capture';
const STUB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:3111';
const STUB_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_perf_harness_key';

const harnessPath = path.resolve('node_modules/.cache/perf/harness.json');
const H = JSON.parse(await readFile(harnessPath, 'utf8'));
const DB_URL = process.env.PERF_DATABASE_URL || H.databaseUrl;

// ---------------------------------------------------------------------------
// Fixture ids
// ---------------------------------------------------------------------------
const sql = DB_URL ? new pg.Client({ connectionString: DB_URL }) : null;
if (sql) await sql.connect().catch((e) => { console.error('fixture db connect failed:', e.message); });

async function one(q) {
  if (!sql) return null;
  try {
    const r = await sql.query(q);
    const row = r.rows[0];
    return row ? (Object.values(row)[0] ?? null) : null;
  } catch (e) {
    console.error('fixture id query failed:', q, e.message);
    return null;
  }
}

const ids = {
  __tmp: null,
  postId: H.postId || await one(`select id from posts order by created_at desc limit 1`),
  conversationId: H.conversationId || await one(`select id from conversations order by last_message_at desc limit 1`),
  gigId: H.gigId || await one(`select id from gigs where status='published' order by created_at desc limit 1`),
  clubId: H.clubId || await one(`select id from communities where kind='club' and status='published' and admin_assigned order by created_at desc limit 1`),
  communitySlug: H.communitySlug || await one(`select slug from communities where kind='community' and status='published' order by created_at desc limit 1`),
  clubSlug: null, // resolved below from the known clubId
  listingId: H.listingId || await one(`select id from marketplace_listings where status='active' order by created_at desc limit 1`),
  eventId: H.eventId || await one(`select id from events where status='published' order by created_at desc limit 1`),
  noticeId: await one(`select id from notices where status='published' order by published_at desc limit 1`),
  lostFoundId: await one(`select id from lost_found order by created_at desc limit 1`),
  housingId: await one(`select id from housing_posts order by created_at desc limit 1`),
  rideId: await one(`select id from ride_posts order by created_at desc limit 1`),
  teamId: await one(`select id from team_posts order by created_at desc limit 1`),
  studyId: await one(`select id from study_partner_posts order by created_at desc limit 1`),
  resourceId: await one(`select id from official_resources where status='published' order by published_at desc limit 1`),
  opportunityId: await one(`select id from opportunities where status='published' order by published_at desc limit 1`),
  projectId: await one(`select id from projects where status='published' order by created_at desc limit 1`),
  achievementId: await one(`select id from profile_achievements where status='published' order by created_at desc limit 1`),
  ticket: await one(`select credential from event_ticket_passes limit 1`),
  ticketAlt: await one(`select credential from event_ticket_passes limit 1 offset 1`),
  username: H.student?.username || await one(`select username from profiles order by username limit 1`),
  otherUsername: await one(`select username from profiles where username <> '${H.student?.username ?? ''}' order by username limit 1`),
  studentProfileId: H.student?.profileId || null,
  otherProfileId: await one(`select id from profiles where username <> '${H.student?.username ?? ''}' order by username limit 1`),
};

// Timetable batches are static (lib/constants DIVISIONS), not database rows.
ids.clubSlug = ids.clubId ? await one(`select slug from communities where id = '${ids.clubId}'`) : (await one(`select slug from communities where kind='club' and status='published' limit 1`));
delete ids.__tmp;
const TT_DIVISIONS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'];

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------
async function mintSession(who) {
  const jar = new Map();
  const client = createServerClient(STUB_URL, STUB_KEY, {
    cookies: {
      getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
      setAll: (c) => { for (const { name, value } of c) jar.set(name, value); },
    },
  });
  const email = { student: 'perf.student1@pccoepune.org', admin: 'perf.admin@pccoepune.org', moderator: 'perf.mod@pccoepune.org', visitor: 'perf.visitor@gmail.com' }[who];
  const { data, error } = await client.auth.signInWithPassword({ email, password: 'perf-password' });
  if (error || !data?.session) throw new Error(`mint ${who}: ${error?.message ?? 'no session'}`);
  return [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
}

const sessions = {};
for (const who of ['student', 'admin', 'moderator']) {
  sessions[who] = await mintSession(who).catch((e) => { console.error(e.message); return null; });
}

// ---------------------------------------------------------------------------
// Route table
// ---------------------------------------------------------------------------
const R = (p) => p.replace(/\[(\w+)\]/g, (_, k) => encodeURIComponent(ids[k] || 'missing'));

const routes = [
  // public
  ['/', 'anon'], ['/', 'student'],
  ['/login', 'anon'], ['/setup', 'anon'], ['/legal', 'anon'], ['/rules', 'anon'],
  ['/guide', 'anon'], ['/map', 'anon'],
  ['/timetable', 'anon'], ['/timetable/offline', 'anon'],
  ['/timetable/fa-ii', 'anon'], ['/timetable/sa', 'anon'],
  ...TT_DIVISIONS.map((d) => [`/timetable/${d}`, 'anon']),
  ['/clubs', 'anon'], [`/c/${ids.clubSlug}`, 'anon'],
  [`/clubs/${ids.clubId}`, 'anon'], // legacy redirect target
  ['/campus/clubs', 'anon'], [`/campus/clubs/${ids.clubId}`, 'anon'],
  ['/campus/events', 'anon'], [`/campus/events/${ids.eventId}`, 'anon'],
  ['/wrapped', 'anon'],
  ['sitemap.xml', 'anon'], ['robots.txt', 'anon'],
  // authenticated shell
  ['/home', 'student'], ['/explore', 'student'],
  ['/explore/resources', 'student'], [`/explore/resources/${ids.resourceId}`, 'student'],
  ['/explore/opportunities', 'student'], [`/explore/opportunities/${ids.opportunityId}`, 'student'],
  ['/explore/projects', 'student'], [`/explore/projects/${ids.projectId}`, 'student'],
  [`/explore/projects/${ids.projectId}/edit`, 'student'],
  ['/explore/collections/robotics', 'student'],
  ['/market', 'student'], [`/market/listing/${ids.listingId}`, 'student'],
  [`/market/listing/${ids.listingId}/edit`, 'student'],
  [`/market/gigs/${ids.gigId}`, 'student'],
  ['/gigs', 'student'], [`/gigs/${ids.gigId}`, 'student'], [`/gigs/${ids.gigId}/edit`, 'student'],
  ['/clubs', 'student'], [`/clubs/${ids.clubId}`, 'student'],
  [`/clubs/${ids.clubId}/edit`, 'student'], [`/clubs/${ids.clubId}/manage`, 'student'],
  ['/communities', 'student'], [`/communities/${ids.communitySlug}`, 'student'],
  [`/communities/${ids.communitySlug}/manage`, 'student'], [`/community/${ids.communitySlug}`, 'student'],
  ['/campus', 'student'],
  [`/campus/events/${ids.eventId}`, 'student'],
  [`/campus/events/${ids.eventId}/dashboard`, 'student'],
  [`/campus/events/${ids.eventId}/check-in`, 'student'],
  [`/campus/events/${ids.eventId}/registrations`, 'student'],
  [`/campus/events/${ids.eventId}/referrals`, 'student'],
  [`/campus/events/${ids.eventId}/payments`, 'student'],
  [`/campus/events/${ids.eventId}/passes/${ids.ticket || ids.ticketAlt || 'missing'}`, 'student'],
  [`/campus/noticeboard/${ids.noticeId || 'missing'}`, 'student'],
  ['/campus/noticeboard', 'student'], ['/campus/noticeboard/archive', 'student'],
  [`/campus/lost-found/${ids.lostFoundId || 'missing'}`, 'student'],
  [`/campus/housing/${ids.housingId || 'missing'}`, 'student'],
  [`/campus/rides/${ids.rideId || 'missing'}`, 'student'],
  [`/campus/teams/${ids.teamId || 'missing'}`, 'student'],
  [`/campus/study/${ids.studyId || 'missing'}`, 'student'],
  ['/campus/utilities', 'student'],
  ['/chat', 'student'], [`/chat/${ids.conversationId}`, 'student'],
  ['/notifications', 'student'],
  ['/profile', 'student'], [`/profile/achievements/${ids.achievementId || 'missing'}/edit`, 'student'],
  [`/user/${ids.username}`, 'student'], [`/user/${ids.otherUsername}`, 'student'],
  [`/post/${ids.postId}`, 'student'],
  ['/account-status', 'student'],
  ['/moderator', 'student'], ['/admin', 'student'],
  // create surfaces
  ['/market/new', 'student'], ['/gigs/new', 'student'], ['/clubs/new', 'student'],
  ['/clubs/request', 'student'], ['/communities/new', 'student'],
  ['/campus/events/new', 'student'], ['/campus/noticeboard/new', 'student'],
  ['/campus/noticeboard/manage', 'student'],
  ['/campus/lost-found/new', 'student'], ['/campus/housing/new', 'student'],
  ['/campus/rides/new', 'student'], ['/campus/teams/new', 'student'],
  ['/campus/study/new', 'student'],
  ['/explore/opportunities/new', 'student'], ['/explore/projects/new', 'student'],
  ['/explore/resources/new', 'student'],
  ['/profile/achievements/new', 'student'],
  ['/settings', 'student'],
  // staff
  ['/moderator', 'moderator'], ['/admin', 'admin'], ['/admin', 'moderator'],
];

// ---------------------------------------------------------------------------
// Crawl
// ---------------------------------------------------------------------------
const textOf = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const slug = (p) => (p === '/' ? 'root' : p.replace(/^\//, '').replace(/[/?&=]/g, '_').replace(/_{2,}/g, '_')) || 'root';

const results = [];
const outRoot = path.resolve(OUT);
await mkdir(outRoot, { recursive: true });

console.log(`Capturing ${routes.length} routes from ${BASE} → ${outRoot} [${LABEL}]`);

let i = 0;
for (const [raw, state] of routes) {
  i += 1;
  const p = raw.startsWith('http') ? raw : R(raw).replace(/^\/?(?![a-z]+:)/, '/').replace(/\/{2,}/g, '/');
  const url = p.startsWith('http') ? p : `${BASE}${p}`;
  const cookie = state === 'anon' ? null : sessions[state];
  const name = `${slug(p)}__${state}`;
  const entry = { route: p, state, url, index: i, name };
  try {
    const res = await fetch(url, {
      redirect: 'manual',
      headers: cookie ? { cookie, accept: 'text/html,application/xhtml+xml' } : { accept: 'text/html,application/xhtml+xml' },
      signal: AbortSignal.timeout(60000),
    });
    const body = await res.text();
    entry.status = res.status;
    entry.finalUrl = res.headers.get('location') ?? url;
    const isText = (res.headers.get('content-type') || '').includes('json');
    // Raw bodies are gzipped evidence (31 MB raw → ~3 MB); .json copies were
    // redundant with the HTML and are no longer written.
    await writeFile(path.join(outRoot, `${name}.html.gz`), gzipSync(Buffer.from(body)));
    const text = isText ? body : textOf(body);
    await writeFile(path.join(outRoot, `${name}.text`), text);
    entry.bytes = Buffer.byteLength(body);
    entry.sha256 = createHash('sha256').update(body).digest('hex').slice(0, 16);
    entry.textSha256 = createHash('sha256').update(text).digest('hex').slice(0, 16);
  } catch (e) {
    entry.error = String(e?.message ?? e);
  }
  if (i % 20 === 0) console.log(`  ${i}/${routes.length} ${entry.route} [${entry.status ?? entry.error}]`);
  results.push(entry);
}

if (sql) await sql.end().catch(() => {});

const manifest = { label: LABEL, base: BASE, capturedAt: new Date().toISOString(), routeCount: results.length, results };
await writeFile(path.join(outRoot, 'manifest.json'), JSON.stringify(manifest, null, 2));
const ok = results.filter((r) => r.status && r.status < 500).length;
console.log(`Done: ${ok}/${results.length} routes responded <500. Manifest: ${path.join(outRoot, 'manifest.json')}`);
