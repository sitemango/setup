import type { ReactNode } from 'react';
import {
  Outlet,
  HeadContent,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router';
import '@/app/globals.css';
import '@/src/fonts.css';
import { ThemeChrome } from '@/components/layout/ThemeChrome';
import { BackgroundBeams } from '@/components/atmosphere/BackgroundBeams';
import { LandingIntro } from '@/components/layout/GalacticIntro';
import { PLATFORM } from '@/lib/constants';
// `SITE_URL` is re-exported by `lib/seo`, but that module is server-only; the
// constant itself lives in the client-safe `lib/canonical`, so import it from
// there (the root route is isomorphic and is also bundled for the client).
import { SITE_URL } from '@/lib/canonical';
import {
  THEME_PREHYDRATION_SCRIPT,
} from '@/lib/theme';
import { LANDING_THEME_SCRIPT } from '@/lib/landing-theme';
import { HOME_INSTALL_CAPTURE_SCRIPT } from '@/lib/install/home-install';
import RetroErrorPage from '@/components/feedback/RetroErrorPage';

/**
 * Campus+ — root route (replaces `app/layout.js`).
 *
 * Geist is the reading and interface family, Instrument Serif the restrained
 * display face, and Geist Mono the readout face. The three faces are self-
 * hosted @font-face assets (see src/fonts.css, files in public/fonts/) with
 * the exact same weights, names and `font-display: swap` behaviour as the
 * original next/font/local declarations.
 *
 * The root starts from the dark palette; the theme pre-hydration script
 * restores an explicit browser-local choice before first paint, and
 * ThemeChrome synchronizes browser chrome after hydration.
 */

const rootHead = {
  meta: [
    { charSet: 'utf-8' },
    { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=5' },
    { title: `${PLATFORM.name} — ${PLATFORM.collegeName}` },
    {
      name: 'description',
      content: `${PLATFORM.tagline} An unofficial platform for ${PLATFORM.collegeName} students.`,
    },
    { name: 'application-name', content: PLATFORM.name },
    // Protected pages default to noindex; indexable public pages override
    // through their own head (lib/seo.js#publicMetadata).
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'theme-color', content: '#14181E' },
  ],
};

// Global 404 (replaces `app/not-found.js` and the per-route `not-found.js`
// files, which all render the same `RetroErrorPage`). In the router's default
// "fuzzy" not-found mode the deepest matched route that defines a
// `notFoundComponent` wins, so defining it once on the root covers every
// page — a bad `/post/<id>`, an unknown `/timetable/<division>`, or any
// unmatched path — with the same "This page went off the air." screen.
export const Route = createRootRoute({
  head: () => rootHead,
  component: RootComponent,
  notFoundComponent: () => <RetroErrorPage />,
});

function RootComponent() {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script id="campusplus-theme">{THEME_PREHYDRATION_SCRIPT}</script>
        <script id="campusplus-landing-theme">{LANDING_THEME_SCRIPT}</script>
        <script id="campusplus-install-capture">{HOME_INSTALL_CAPTURE_SCRIPT}</script>
      </head>
      <body className="campus-fonts min-h-svh bg-canvas text-ink antialiased">
        <ThemeChrome />
        <BackgroundBeams />
        <LandingIntro>
          <Outlet />
        </LandingIntro>
        <Scripts />
      </body>
    </html>
  );
}
