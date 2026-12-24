import { createFileRoute, redirect } from '@tanstack/react-router';
// `app/guide/page.js` — keep old bookmarks safe while retiring the first-visit guide.
export const Route = createFileRoute('/guide')({
  beforeLoad: () => {
    throw redirect({ href: '/' });
  },
  component: () => null,
});
