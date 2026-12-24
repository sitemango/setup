import type { ReactNode } from 'react';
import { getCurrentUser, requireUser } from '@/lib/auth/session';
import { buildShellFrame } from '@/components/layout/AuthenticatedAppFrame';
import { OptionalAppFrame } from '@/components/layout/OptionalAppFrame';
import { PublicFrame } from '@/components/layout/PublicFrame';
// Public discovery stylesheets (ported from the `app/(shell)/(public)/layout.js`
// group layout; class-scoped, so loading them for every shell page is harmless).
import '@/app/styles/sections.css';
import '@/app/styles/calendar.css';
import '@/app/styles/lumen.css';
import '@/app/styles/aurora.css';
import '@/app/styles/liquid-glass.css';

/**
 * Shared application shell helpers (port of the `app/(shell)` route group).
 *
 * TanStack Start uses a single route tree (no Next.js route groups), and a
 * root-level pathless group conflicts with the `/` index route. So the shell
 * chrome is applied per page through these two helpers rather than a nested
 * pathless layout:
 *
 *   - `shellLoader` resolves the optional session once per request (and, for
 *     protected pages, enforces the `requireUser` account gate) and returns the
 *     frame payload together with the page's own data.
 *   - `Shell` wraps a page in `OptionalAppFrame` (and, for public discovery
 *     pages, `PublicFrame`).
 *
 * A page outside the shell (landing, login, legal, timetable, …) simply omits
 * both and renders directly under the root layout.
 */

export type ShellLoaderResult<T extends Record<string, unknown> = Record<string, unknown>> = {
  frame: unknown;
} & T;

export function shellLoader<T extends Record<string, unknown> = Record<string, unknown>>(
  options: {
    /** Enforce the protected account boundary (`requireUser`). */
    gate?: boolean;
    /** Resolve additional page data, merged into the returned object. */
    data?: (ctx: { params: Record<string, string>; search: Record<string, unknown> }) => Promise<T>;
  } = {},
) {
  return async (ctx: {
    params: Record<string, string>;
    location?: { search?: Record<string, unknown> };
  }) => {
    if (options.gate) await requireUser();
    const user = await getCurrentUser();
    const frame = await buildShellFrame(user);
    // Search params live at `ctx.location.search` (an object), NOT `ctx.search`
    // (undefined in this TanStack Start version).
    const search = (ctx.location?.search ?? {}) as Record<string, unknown>;
    const extra = (await options.data?.({ params: ctx.params, search })) ?? {};
    return { frame, ...extra } as ShellLoaderResult<T>;
  };
}

/**
 * Wrap page content in the shared shell. `public` additionally applies the
 * public discovery footer (the ported `PublicFrame`).
 */
export function Shell({
  frame,
  public: isPublic = false,
  children,
}: {
  frame: unknown;
  public?: boolean;
  children: ReactNode;
}) {
  const content = isPublic ? <PublicFrame>{children}</PublicFrame> : children;
  return <OptionalAppFrame frame={frame}>{content}</OptionalAppFrame>;
}
