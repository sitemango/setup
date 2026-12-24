import { createFileRoute } from '@tanstack/react-router';
import { normalizeBranch } from '@/lib/branches';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { listResources } from '@/lib/data/campus';
import { ROUTES } from '@/lib/constants';
import { PageHeader, EmptyState, Notice } from '@/components/ui';
import { ContentCard } from '@/components/content/ContentCard';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/**
 * A subject collection (spec §34). Port of
 * `app/(shell)/(app)/explore/collections/[subject]/page.js`. TanStack
 * pre-decodes route params, so `params.subject` is already the decoded name.
 */
export const Route = createFileRoute('/explore/collections/$subject')({
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      await requireUser();
      const supabase = await getServerClient();
      const name = (params.subject || '').slice(0, 120);
      const { items, unavailable } = name
        ? await listResources(supabase, { limit: 60, subject: name })
        : { items: [], unavailable: false };
      return { name, items, unavailable };
    },
  }),
  head: ({ params }) => {
    const name = params.subject || '';
    return publicHead({ title: name ? `${name} collection` : 'Collection' });
  },
  component: CollectionPage,
});

function CollectionPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { name, items, unavailable } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title={name || 'Collection'}
          description="Every published resource filed under this subject."
          back={{ href: '/explore/resources', label: 'Resources' }}
        />
        {unavailable ? <Notice tone="warning" icon="flag">This collection could not be loaded right now.</Notice> : null}
        {!unavailable && !items.length ? (
          <EmptyState
            icon="book"
            title="Nothing filed here yet"
            description="Resources tagged with this subject will appear here once published."
          />
        ) : null}
        <section aria-label="Resources in this subject" className="flex flex-col gap-3">
          {items.map((resource) => (
            <ContentCard
              key={resource.id}
              href={ROUTES.resource(resource.id)}
              title={resource.title}
              description={resource.description}
              icon="link"
              official={resource.is_official}
              badges={[
                ...(resource.type ? [{ label: resource.type }] : []),
                ...(resource.branch ? [{ label: normalizeBranch(resource.branch) }] : []),
              ]}
            />
          ))}
        </section>
      </div>
    </Shell>
  );
}
