import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/timetable/$division')({
  component: () => <div data-division-stub>division</div>,
});
