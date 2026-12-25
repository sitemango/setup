import { Outlet, createFileRoute } from '@tanstack/react-router';

/**
 * Messages board layout. Port of `app/(shell)/(app)/chat/` — the group layout
 * only applies the shell (handled per page via `Shell`) and passes children
 * through, so this is a bare pass-through for the inbox (`index`) and a single
 * conversation (`$id`).
 */
export const Route = createFileRoute('/chat')({
  component: () => <Outlet />,
});
