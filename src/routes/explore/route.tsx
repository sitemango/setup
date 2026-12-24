import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * Explore layout — a bare pass-through for the discovery sub-boards
 * (opportunities / projects / resources / collections). The hub lives at
 * `./index`; each sub-page renders its own `Shell`, so this adds no theme of
 * its own (the source `explore/` folder had no `layout.js`).
 */
export const Route = createFileRoute('/explore')({
  component: () => <Outlet />,
});
