import { createFileRoute, Link } from '@tanstack/react-router';
import { probeServerFn } from '@/src/probe-fn';

export const Route = createFileRoute('/')({
  loader: () => probeServerFn(),
  head: () => ({ meta: [{ title: 'Home' }] }),
  component: ProbeHome,
});

function ProbeHome() {
  const data = Route.useLoaderData();
  return (
    <main style={{ padding: 24, fontFamily: 'var(--font-body)' }}>
      <h1>Campus+ probe</h1>
      <pre style={{ background: '#14181E', color: '#F8F7F4', padding: 12, borderRadius: 8 }}>
        {JSON.stringify(data, null, 2)}
      </pre>
      <Link to="/probe2" style={{ display: 'inline-block', marginTop: 16, color: '#F97316' }}>
        client-navigate to probe2
      </Link>
    </main>
  );
}
