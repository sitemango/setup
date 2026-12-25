import { createFileRoute, redirect } from '@tanstack/react-router';

/**
 * `/guide` — keep old bookmarks safe while retiring the first-visit guide.
 * Port of `app/guide/page.js`. Lives at the index so the dev-only
 * `intro-preview` sibling keeps its own address.
 */
export const Route = createFileRoute('/guide/')({
  beforeLoad: () => {
    throw redirect({ href: '/' });
  },
  component: () => null,
});
