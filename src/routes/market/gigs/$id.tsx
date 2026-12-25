import { createFileRoute, redirect } from '@tanstack/react-router';
import { ROUTES, UUID_REGEX } from '@/lib/constants';
import { notFound } from '@tanstack/react-router';
import { publicHead } from '@/src/compat/head';

/**
 * Legacy address for a gig.
 *
 * Gigs moved to their own section (`/gigs/<id>`). Every notification, search
 * result and bookmarked link created before the move points here, so this
 * route keeps resolving instead of 404ing. `tests/spec.test.js` pins the path.
 */
export const Route = createFileRoute('/market/gigs/$id')({
  beforeLoad: ({ params }) => {
    const { id } = params;
    if (!UUID_REGEX.test(id)) throw notFound();
    throw redirect({ href: ROUTES.gig(id), statusCode: 307 });
  },
  head: () => publicHead({ title: 'Gig', index: false }),
  component: () => null,
});
