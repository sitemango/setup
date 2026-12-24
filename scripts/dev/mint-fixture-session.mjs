#!/usr/bin/env node
/**
 * Mints a real session cookie for one of the perf-fixture accounts by signing
 * in directly against the disposable Supabase stub (password flow, which the
 * stub implements like the hosted platform does). Prints the exact
 * `name=value` cookie so a crawl script can authenticate the app's SSR pages.
 *
 * This is development evidence tooling only: it never runs in production and
 * the accounts exist only in the throwaway fixture database.
 *
 *   node scripts/dev/mint-fixture-session.mjs <student|admin|moderator|visitor> [stubUrl]
 */

import { createServerClient } from '@supabase/ssr';

const ACCOUNTS = {
  student: 'perf.student1@pccoepune.org',
  moderator: 'perf.mod@pccoepune.org',
  admin: 'perf.admin@pccoepune.org',
  visitor: 'perf.visitor@gmail.com',
};

const who = process.argv[2];
const stubUrl = process.argv[3] || process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:3111';
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_perf_harness_key';

if (!ACCOUNTS[who]) {
  console.error(`usage: mint-fixture-session.mjs <${Object.keys(ACCOUNTS).join('|')}>`);
  process.exit(2);
}

const jar = new Map();
const client = createServerClient(stubUrl, key, {
  cookies: {
    getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
    setAll: (cookiesToSet) => {
      for (const { name, value } of cookiesToSet) jar.set(name, value);
    },
  },
});

const { data, error } = await client.auth.signInWithPassword({
  email: ACCOUNTS[who],
  password: 'perf-password',
});

if (error || !data?.session) {
  console.error('sign-in failed:', error?.message ?? 'no session');
  process.exit(1);
}

console.log([...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; '));
