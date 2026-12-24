import { createFileRoute, notFound } from '@tanstack/react-router';
import { ProjectGallery } from '@/components/campus/ProjectGallery';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { UUID_REGEX } from '@/lib/constants';
import { PageHeader, Notice } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { updateOwnCampusBoard } from '@/lib/actions/campus-board';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Edit project. Port of `app/(shell)/(app)/explore/projects/[id]/edit/page.js`. */
export const Route = createFileRoute('/explore/projects/$id/edit')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const db = await getServerClient();
      const { data: record, error } = await db.from('projects').select('*').eq('id', params.id).eq('creator_id', user.profile.id).maybeSingle();
      if (error || !record) throw notFound();
      return { id: params.id, record, username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Edit project' }),
  component: EditProjectPage,
});

function EditProjectPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { id, record, username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Edit project" back={{ href: '/explore/projects', label: 'Project' }} />
        {record.status !== 'published' ? <Notice tone="warning" icon="flag">Editing does not change this post’s moderation status.</Notice> : null}
        <ProjectGallery postId={id} manage username={username} />
        <ActionForm
          action={updateOwnCampusBoard}
          hidden={{ id, type: 'projects' }}
          submitLabel="Save changes"
          cancelHref="/explore/projects"
          resetOnSuccess={false}
          fields={[
            { name: 'title', label: 'Title', type: 'text', defaultValue: record.title ?? '', maxLength: 140, required: true },
            { name: 'description', label: 'What does it do?', type: 'textarea', defaultValue: record.description ?? '', maxLength: 2000, required: true },
            { name: 'technologies', label: 'Built with', type: 'text', defaultValue: record.technologies ?? '', maxLength: 300, required: true },
            { name: 'repo_url', label: 'Repository', type: 'text', defaultValue: record.repo_url ?? '' },
            { name: 'live_url', label: 'Live demo', type: 'text', defaultValue: record.live_url ?? '' },
            { name: 'team_members', label: 'Team', type: 'text', defaultValue: record.team_members ?? '', maxLength: 300 },
          ]}
        />
      </div>
    </Shell>
  );
}
