import { createFileRoute } from '@tanstack/react-router';
import { ProjectGallery } from '@/components/campus/ProjectGallery';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { can, toActor } from '@/lib/permissions/authorization';
import { listProjects } from '@/lib/data/campus';
import { ROUTES } from '@/lib/constants';
import { PageHeader, EmptyState, Notice, LinkButton } from '@/components/ui';
import { ContentCard } from '@/components/content/ContentCard';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Project showcase (spec §36). Port of `app/(shell)/(app)/explore/projects/page.js`. */
export const Route = createFileRoute('/explore/projects/')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const supabase = await getServerClient();
      const actor = toActor(user);
      const { items, unavailable } = await listProjects(supabase, { limit: 30 });
      const ids = [...new Set(items.map((project) => project.creator_id))];
      const creatorsById = {};
      if (ids.length) {
        const { data } = await supabase.from('public_profiles').select('id, username, display_name').in('id', ids);
        for (const person of data || []) creatorsById[person.id] = person;
      }
      return { items, unavailable, creatorsById, canCreate: can(actor, 'create_projects') };
    },
  }),
  head: () => publicHead({ title: 'Projects' }),
  component: ProjectsPage,
});

function ProjectsPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { items, unavailable, creatorsById, canCreate } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Projects"
          description="What students are building — with a link to the code or a demo."
          back={{ href: ROUTES.explore, label: 'Explore' }}
          action={canCreate ? <LinkButton href="/explore/projects/new" size="sm" icon="plus">Add your project</LinkButton> : null}
        />
        {unavailable ? <Notice tone="warning" icon="flag">Projects could not be loaded right now.</Notice> : null}
        {!unavailable && !items.length ? (
          <EmptyState
            icon="sparkle"
            title="No projects yet"
            description="Add yours: what it does, what you built it with, and where to find it."
            action={canCreate ? <LinkButton href="/explore/projects/new" variant="primary" size="sm">Add your project</LinkButton> : null}
          />
        ) : null}
        <section aria-label="Projects" className="flex flex-col gap-3">
          {items.map((project) => {
            const creator = creatorsById[project.creator_id];
            return (
              <ContentCard
                key={project.id}
                media={<ProjectGallery postId={project.id} coverOnly />}
                href={ROUTES.project(project.id)}
                title={project.title}
                description={project.description}
                icon="sparkle"
                badges={[
                  ...(project.technologies ? [{ label: project.technologies }] : []),
                  ...(project.team_members ? [{ label: project.team_members }] : []),
                ]}
                meta={[creator ? `@${creator.username}` : null]}
              />
            );
          })}
        </section>
      </div>
    </Shell>
  );
}
