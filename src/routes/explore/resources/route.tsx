import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * Resource hub layout — a bare pass-through so the list (`index`), the detail
 * (`$id`) and the submit form (`new`) are siblings instead of the list
 * swallowing its children. Mirrors the `campus/events` route shape.
 */
export const Route = createFileRoute('/explore/resources')({
  component: () => <Outlet />,
});
