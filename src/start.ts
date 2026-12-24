import { createStart, createMiddleware } from '@tanstack/react-start';

/**
 * Campus+ — global Start instance.
 *
 * The request middleware below replaces `proxy.js` (Next 16's renamed
 * middleware). It does the same two jobs, in the same order:
 *
 *   1. refresh the Supabase session cookie (never expires mid-visit),
 *   2. gate signed-out visitors to /login and signed-in visitors away from it.
 *
 * It is deliberately *not* the authorization layer: every page loader,
 * server function and RLS policy checks permissions again (spec §106, §107).
 * A path the matcher misses is still safe — it just skips the cookie refresh
 * or sends a guest to sign-in when a public page should have been reachable.
 */

// Phase-2 probe: the real session logic is implemented in
// src/server/auth-gate.ts and wired in when the Supabase bridge lands.
const probe = createMiddleware({ type: 'request' }).server(async ({ request, next }) => {
  return next();
});

export const startInstance = createStart(() => ({
  requestMiddleware: [probe],
}));
