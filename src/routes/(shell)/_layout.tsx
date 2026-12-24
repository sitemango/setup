import { createFileRoute, Outlet } from '@tanstack/react-router';
export const Route = createFileRoute('/(shell)/_layout')({ component: () => <div data-shell><Outlet /></div> });
