import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * Share the Explore/Market title treatment across event pages. Port of
 * `app/(shell)/(public)/campus/events/layout.js`.
 */
export const Route = createFileRoute('/campus/events')({
  component: () => (
    <div className="event-page-theme">
      <Outlet />
    </div>
  ),
});
