import { createFileRoute, redirect } from '@tanstack/react-router';
import { getCurrentUser } from '@/lib/auth/session';
import PlatformPage from '@/components/public-landing/PlatformPage';
import '@/app/styles/public-landing.generated.css';
import '@/app/styles/public-landing-atmosphere.css';
import JsonLd from '@/components/seo/JsonLd';
import { publicMetadata } from '@/lib/seo';
import { SITE_URL } from '@/lib/canonical';
import { toTanStackHead } from '@/src/compat/head';

// Metadata content (single source of truth: lib/seo.js). Computed inside the
// loader — server-side — and read back by `head` through the loader data.
function landingMeta() {
  return publicMetadata({
    title: 'Campus+ | PCCOE Timetables, Clubs and Campus Life',
    description:
      'Discover Campus+, the independent PCCOE student platform for timetables, clubs, events, communities, marketplace and campus life.',
    canonical: '/',
    imageAlt: 'Campus+ student platform',
  });
}

export const Route = createFileRoute('/')({
  head: (ctx) => toTanStackHead(ctx.loaderData?.meta),
  // The entry varies by session and must never be cached between visitors.
  // Start loaders are fresh per navigation/request (no ISR), matching the
  // original `dynamic = 'force-dynamic'`.
  loader: async () => {
    const user = await getCurrentUser();
    // The dashboard's existing gate handles onboarding and account status.
    if (user) throw redirect({ href: '/home' });
    return { meta: landingMeta() };
  },
  component: LandingComponent,
});

function LandingComponent() {
  return (
    <>
      <JsonLd
        value={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'Campus+',
          url: SITE_URL,
          description: 'An independent student-built platform for campus life at PCCOE.',
        }}
      />
      <noscript>
        <style>{`[data-platform] [data-reveal], [data-platform] .photo-img { opacity: 1 !important; translate: none !important; scale: none !important; rotate: none !important; } [data-platform] .mask-reveal, [data-platform] .line-mask { clip-path: none !important; } [data-platform] .mask-reveal > *, [data-platform] .line-mask > span, [data-platform] .scrub-g { transform: none !important; opacity: 1 !important; } [data-platform] .cine-clip, [data-platform] .intro-wipe { clip-path: none !important; }`}</style>
      </noscript>
      <PlatformPage />
    </>
  );
}
