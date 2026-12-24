import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * Project showcase layout — a bare pass-through so the list (`index`), the
 * detail subtree (`$id`) and the add form (`new`) are siblings instead of the
 * list swallowing its children. Mirrors the `campus/events` route shape.
 */
export const Route = createFileRoute('/explore/projects')({
  component: () => <Outlet />,
});
