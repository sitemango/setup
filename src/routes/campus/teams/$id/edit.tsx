import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { UUID_REGEX } from '@/lib/constants';
import { PageHeader, Notice } from '@/components/ui';
import { TeamGallery } from '@/components/campus/TeamGallery';
import { ActionForm } from '@/components/forms/ActionForm';
import { updateOwnCampusBoard } from '@/lib/actions/campus-board';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Edit a team request (owner only). Port of `app/(shell)/(app)/campus/teams/[id]/edit/page.js`. */
export const Route = createFileRoute('/campus/teams/$id/edit')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params }) => {
      const user = await requireUser();
      const db = await getServerClient();
      const { data: team, error } = await db
        .from('team_posts')
        .select('id,creator_id,project_name,description,required_skills,team_size,deadline,status,project_id')
        .eq('id', params.id)
        .eq('creator_id', user.profile.id)
        .maybeSingle();
      if (error || !team) throw notFound();
      const { data: projects } = await db
        .from('projects')
        .select('id,title')
        .eq('creator_id', user.profile.id)
        .eq('status', 'published')
        .order('title')
        .limit(100);
      const options = (projects || []).map((project) => ({ value: project.id, label: project.title }));
      if (team.project_id && !options.some((project) => project.value === team.project_id)) options.push({ value: team.project_id, label: 'Keep current project' });
      return { team, options, username: user.profile.username };
    },
  }),
  head: () => publicHead({ title: 'Edit team request' }),
  component: EditTeamPage,
});

function EditTeamPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { team, options, username } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Edit team request" back={{ href: `/campus/teams/${team.id}`, label: 'Team request' }} />
        {team.status !== 'published' ? <Notice tone="warning">Editing does not change moderation status.</Notice> : null}
        <TeamGallery postId={team.id} manage username={username} />
        <ActionForm
          action={updateOwnCampusBoard}
          hidden={{ id: team.id, type: 'teams' }}
          resetOnSuccess={false}
          cancelHref={`/campus/teams/${team.id}`}
          fields={[
            { name: 'project_id', label: 'Your published project (optional)', type: 'select', defaultValue: team.project_id || '', options },
            { name: 'project_name', label: 'Project or hackathon', required: true, maxLength: 140, defaultValue: team.project_name },
            { name: 'description', label: 'Description', type: 'textarea', required: true, maxLength: 1500, defaultValue: team.description },
            { name: 'required_skills', label: 'Required skills', required: true, maxLength: 300, defaultValue: team.required_skills },
            { name: 'team_size', label: 'Team size', type: 'number', min: 1, max: 50, defaultValue: team.team_size ?? '' },
            { name: 'deadline', label: 'Deadline', type: 'date', defaultValue: team.deadline || '' },
          ]}
        />
      </div>
    </Shell>
  );
}
