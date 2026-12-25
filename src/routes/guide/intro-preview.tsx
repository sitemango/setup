import { createFileRoute, notFound } from '@tanstack/react-router';
import GalacticIntro from '@/components/layout/GalacticIntro';
import { publicHead } from '@/src/compat/head';

/**
 * A local-only preview for reviewing the home intro without a signed-in
 * session. Port of `app/guide/intro-preview/page.js`.
 */
export const Route = createFileRoute('/guide/intro-preview')({
  beforeLoad: () => {
    if (process.env.NODE_ENV !== 'development') throw notFound();
  },
  head: () => publicHead({ title: 'Intro preview', robots: { index: false, follow: false } }),
  component: IntroPreview,
});

function IntroPreview() {
  return (
    <GalacticIntro>
      <main style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: '2rem' }}>
        <div>
          <h1>Intro complete</h1>
          <p>Refresh this page to replay the animation.</p>
        </div>
      </main>
    </GalacticIntro>
  );
}
