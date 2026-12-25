import { createFileRoute, notFound } from '@tanstack/react-router';
import { OnboardingForm } from '@/components/auth/OnboardingForm';
import { publicHead } from '@/src/compat/head';

/**
 * Onboarding sample flow preview (development only). Port of
 * `app/onboarding-preview/page.js` — renders the form in `preview` mode with
 * the full student experience and sample data.
 */
export const Route = createFileRoute('/onboarding-preview')({
  beforeLoad: () => {
    if (process.env.NODE_ENV !== 'development') throw notFound();
  },
  head: () => publicHead({ title: 'Onboarding preview', robots: { index: false, follow: false } }),
  component: OnboardingPreview,
});

function OnboardingPreview() {
  return <OnboardingForm preview />;
}
