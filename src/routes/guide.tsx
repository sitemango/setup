import { createFileRoute, Outlet } from '@tanstack/react-router';

/**
 * Layout route for the `/guide` subtree (owns the prefix). Renders its child —
 * the retired-guide redirect (`index.tsx`) or the dev-only intro preview
 * (`intro-preview.tsx`). Bare layout so the sibling preview keeps its address
 * instead of inheriting the parent's redirect.
 */
export const Route = createFileRoute('/guide')({
  component: () => <Outlet />,
});
