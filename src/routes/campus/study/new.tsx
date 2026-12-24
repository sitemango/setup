import { createFileRoute } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { can, toActor } from '@/lib/permissions/authorization';
import { ROUTES } from '@/lib/constants';
import { PageHeader, Notice, Card } from '@/components/ui';
import { StudyPostForm } from '@/components/study/StudyPostForm';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Publish an opt-in study partner request. Port of `app/(shell)/(app)/campus/study/new/page.js`. */
export const Route = createFileRoute('/campus/study/new')({
  loader: shellLoader({
    gate: true,
    data: async () => {
      const user = await requireUser();
      return { canCreate: can(toActor(user), 'create_study_posts') };
    },
  }),
  head: () => publicHead({ title: 'Post a study request' }),
  component: NewStudyPage,
});

function NewStudyPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { canCreate } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        {!canCreate ? (
          <>
            <PageHeader title="Post a study request" back={{ href: ROUTES.study, label: 'Study finder' }} />
            <Notice tone="warning" icon="lock">Your account cannot post study requests right now.</Notice>
          </>
        ) : (
          <>
            <PageHeader
              title="Post a study request"
              description="Say what you want to study and roughly when you are free."
              back={{ href: ROUTES.study, label: 'Study finder' }}
            />
            <Card className="p-4 text-[0.8125rem] leading-relaxed text-muted">
              <strong className="text-ink">Stay coarse, stay safe.</strong> Share your subject and rough
              availability — never exact meeting times, room numbers, phone numbers or links to personal
              calendars. Interested students message you here on Campus+, and you can close the request
              any time.
            </Card>
            <StudyPostForm />
          </>
        )}
      </div>
    </Shell>
  );
}
