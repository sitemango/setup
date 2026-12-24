import { createFileRoute, redirect } from '@tanstack/react-router';

/**
 * Preserve existing links while replacing the expired assessment page. Port of
 * `app/timetable/fa-ii/page.js` — forwards to the current `/timetable/sa`.
 */
export const Route = createFileRoute('/timetable/fa-ii')({
  beforeLoad: () => {
    throw redirect({ to: '/timetable/sa', statusCode: 307 });
  },
  component: () => null,
});
