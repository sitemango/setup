/**
 * Server-side executor for the ported Next.js Server Actions.
 *
 * The original app called `'use server'` action functions directly from client
 * components; Next serialised the call over the network. TanStack Start has no
 * such protocol, so the client bundle instead POSTs the form `FormData` here
 * (see `lib/actions/client-proxy.js` and the `campus:actions-client-proxy`
 * Vite plugin, which rewrites `@/lib/actions/<module>` imports to proxies in
 * the client bundle only). This endpoint runs the real function in the server
 * bundle — real session, server Supabase client, `node:crypto`, real env vars
 * — and answers with the function's result (or a `toActionError()` payload),
 * the same JSON contract the forms always consumed.
 *
 * Only the exported functions of the modules in `REGISTRY` are reachable;
 * anything else is 404. The raw multipart body (including uploaded files) is
 * handed to the action as a `FormData`, exactly as Next delivered it.
 */
import { NextResponse } from 'next/server';
import { sameOrigin } from '@/lib/storage/post-access';
import { toActionError } from '@/lib/errors';

import * as achievements from '@/lib/actions/achievements';
import * as admin from '@/lib/actions/admin';
import * as auth from '@/lib/actions/auth';
import * as backup from '@/lib/actions/backup';
import * as campusBoard from '@/lib/actions/campus-board';
import * as campus from '@/lib/actions/campus';
import * as clubRequests from '@/lib/actions/club-requests';
import * as communities from '@/lib/actions/communities';
import * as eventAccess from '@/lib/actions/event-access';
import * as eventCheckin from '@/lib/actions/event-checkin';
import * as eventPayments from '@/lib/actions/event-payments';
import * as eventReferrals from '@/lib/actions/event-referrals';
import * as eventTickets from '@/lib/actions/event-tickets';
import * as follows from '@/lib/actions/follows';
import * as marketplace from '@/lib/actions/marketplace';
import * as messaging from '@/lib/actions/messaging';
import * as moderation from '@/lib/actions/moderation';
import * as notifications from '@/lib/actions/notifications';
import * as profile from '@/lib/actions/profile';
import * as random from '@/lib/actions/random';
import * as reminders from '@/lib/actions/reminders';
import * as social from '@/lib/actions/social';

const REGISTRY = {
  achievements,
  admin,
  auth,
  backup,
  'campus-board': campusBoard,
  campus,
  'club-requests': clubRequests,
  communities,
  'event-access': eventAccess,
  'event-checkin': eventCheckin,
  'event-payments': eventPayments,
  'event-referrals': eventReferrals,
  'event-tickets': eventTickets,
  follows,
  marketplace,
  messaging,
  moderation,
  notifications,
  profile,
  random,
  reminders,
  social,
};

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie', 'X-Content-Type-Options': 'nosniff' };
const json = (body, status = 200) => NextResponse.json(body, { status, headers });

export async function POST(request, { params }) {
  if (!sameOrigin(request)) return json({ ok: false, error: 'Invalid request.' }, 403);
  const { module, name } = await params;
  const mod = REGISTRY[module];
  if (
    !mod
    || typeof name !== 'string'
    || !/^[a-z][A-Za-z0-9]*$/.test(name)
    || !Object.hasOwn(mod, name)
    || typeof mod[name] !== 'function'
  ) {
    return json({ ok: false, error: 'Unknown action.' }, 404);
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return json({ ok: false, error: 'Invalid form body.' }, 400);
  }

  try {
    const result = await mod[name](formData);
    // The form contract: an object ({ ok, error?, code?, details?, href? }).
    // Actions that return nothing resolve as a plain success.
    return json(result && typeof result === 'object' ? result : { ok: true });
  } catch (error) {
    const status =
      error && typeof error.status === 'number' && error.status >= 400 && error.status < 600
        ? error.status
        : 500;
    return json(toActionError(error), status);
  }
}
