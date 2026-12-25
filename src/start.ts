import { createStart, createMiddleware } from '@tanstack/react-start';
import { dispatchServerRoute } from '@/src/server-api/dispatch';

/**
 * Campus+ — global Start instance.
 *
 * The single request middleware serves the ported Next.js *server* surface
 * that has no page route: the ~52 `app/api/**` handlers, the OAuth
 * `/auth/callback`, the per-batch timetable manifest, and the metadata files
 * (robots.txt, sitemap.xml, the PWA manifest, the /wrapped OpenGraph image).
 *
 * `dispatchServerRoute` inspects the pathname and, for a known server route,
 * invokes the matching ported handler and returns its `Response` (which the
 * Start pipeline then reconciles — staging any session cookie the handler
 * wrote). For everything else it returns null and the middleware calls
 * `next()`, letting the app router render the page or server function.
 *
 * Authorization still lives in the handlers themselves (`getCurrentUser` /
 * `requireUser` + RLS) and in each page loader — this is routing, not the
 * security boundary (spec §106, §107).
 */
const serverRoutes = createMiddleware({ type: 'request' }).server(async ({ request, pathname, next, handlerType }) => {
  const response = await dispatchServerRoute(request, pathname, handlerType);
  if (response) return response;
  return next();
});

export const startInstance = createStart(() => ({
  requestMiddleware: [serverRoutes],
}));
