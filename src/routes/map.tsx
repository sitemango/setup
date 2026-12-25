import { createFileRoute } from '@tanstack/react-router';
import '@/app/styles/campus-map.css';
import { Icon } from '@/components/ui/icons';
import { CampusMapDashboard } from '@/components/map/CampusMapDashboard';
import { publicMetadata } from '@/lib/seo';
import { publicHead } from '@/src/compat/head';
import { shellLoader, Shell } from '@/src/shell';

/**
 * Campus Map — the interactive reconstruction of the PCCOE site plan.
 *
 * The heading block follows the dashboard design: pin glyph, white display
 * type with the word "Map" in the orange gradient, muted subtitle and a short
 * lit rule. The dashboard below is the two-column illuminated shell. Port of
 * `app/(shell)/map/page.js` (+ the page's layout wrapper and CSS).
 */
export const Route = createFileRoute('/map')({
  loader: shellLoader(),
  head: () =>
    publicHead(
      publicMetadata({
        title: 'Campus Map',
        description:
          'Explore the layout of the Pimpri Chinchwad College of Engineering campus — an interactive, surveyed plan of every building, ground and gate.',
      }),
    ),
  component: MapPage,
});

function MapPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;

  return (
    <Shell frame={frame}>
      <div className="cm-page">
        <main className="cm-main campus-experience campus-experience--map">
          <header className="cm-head">
            <h1 className="cm-head__title">
              <span className="cm-head__pin" aria-hidden="true">
                <Icon name="mapPin" size={40} />
              </span>
              Campus <span className="cm-head__accent">Map</span>
            </h1>
            <p className="cm-head__sub">Explore the layout of our college campus</p>
            <span className="cm-head__rule" aria-hidden="true" />
          </header>

          <CampusMapDashboard />
        </main>
      </div>
    </Shell>
  );
}
