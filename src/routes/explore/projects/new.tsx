import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { can, toActor } from '@/lib/permissions/authorization';
import { PageHeader, Notice } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { createProject } from '@/lib/actions/campus';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Add a project (spec §36). Port of `app/(shell)/(app)/explore/projects/new/page.js`. */
export const Route = createFileRoute('/explore/projects/new')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      const actor = toActor(user);
      return { canCreate: can(actor, 'create_projects'), username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Add your project' }),
  component: NewProjectPage,
});

function NewProjectPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { canCreate, username } = data;

  if (!canCreate) {
    return (
      <Shell frame={frame}>
        <div className="flex flex-col gap-4">
          <PageHeader title="Add your project" back={{ href: '/explore/projects', label: 'Projects' }} />
          <Notice tone="warning" icon="lock">Your account cannot add projects right now.</Notice>
        </div>
      </Shell>
    );
  }

  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Add your project"
          description="Tell people what it does and how to see it. Repo and demo links open externally."
          back={{ href: '/explore/projects', label: 'Projects' }}
        />
        <ActionForm
          action={createProject}
          projectAttachments={username}
          submitLabel="Publish project"
          successMessage="Published."
          redirectTo="/explore/projects"
          resetOnSuccess={false}
          cancelHref="/explore/projects"
          fields={[
            { name: 'title', label: 'Title', required: true, maxLength: 140 },
            { name: 'description', label: 'What does it do?', type: 'textarea', required: true, maxLength: 2000 },
            { name: 'technologies', label: 'Built with', maxLength: 300, placeholder: 'Next.js, Supabase, Tailwind' },
            { name: 'repo_url', label: 'Repository', placeholder: 'https://github.com/…' },
            { name: 'live_url', label: 'Live demo', placeholder: 'https://…' },
            { name: 'team_members', label: 'Team', maxLength: 300, hint: 'Names or usernames of everyone involved.' },
          ]}
        />
      </div>
    </Shell>
  );
}
