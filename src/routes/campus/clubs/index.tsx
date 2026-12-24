import { createFileRoute, redirect } from '@tanstack/react-router';
import { ROUTES } from '@/lib/constants';

/**
 * The old clubs board lived under Campus. Clubs now have their own section at
 * `/clubs`, so this address forwards there (307) instead of showing a second,
 * slightly different list (one surface, no duplicated nav). Port of
 * `app/(shell)/(public)/campus/clubs/page.js`.
 */
export const Route = createFileRoute('/campus/clubs/')({
  beforeLoad: () => {
    throw redirect({ to: ROUTES.clubs, statusCode: 307 });
  },
  component: () => null,
});
