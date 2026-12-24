import { createFileRoute } from '@tanstack/react-router';
import WrappedExperience from '@/components/wrapped/WrappedExperience';
import '@/app/wrapped/wrapped.css';
import { toTanStackHead } from '@/src/compat/head';

const wrappedMetadata = {
  title: 'Campus+ Wrapped — The First Chapter · Campus+',
  description: 'Three months. One campus. A thousand little moments. Explore the first chapter of Campus+.',
  alternates: { canonical: '/wrapped' },
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Campus+ Wrapped — The First Chapter',
    description: 'Three months. One campus. A thousand little moments.',
    url: '/wrapped',
    type: 'website',
    siteName: 'Campus+',
    locale: 'en_IN',
    images: [{ url: '/wrapped/opengraph-image', width: 1200, height: 630, alt: 'Campus+ Wrapped — The First Chapter' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Campus+ Wrapped — The First Chapter',
    description: 'Three months. One campus. A thousand little moments.',
    images: [{ url: '/wrapped/opengraph-image', alt: 'Campus+ Wrapped — The First Chapter' }],
  },
};

export const Route = createFileRoute('/wrapped')({
  head: () => toTanStackHead(wrappedMetadata),
  component: () => <WrappedExperience />,
});
