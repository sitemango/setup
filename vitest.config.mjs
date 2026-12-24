import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  // The app writes JSX in .js files (the Next.js convention used throughout
  // app/ and components/). Teach the test transform the same thing, scoped to
  // components and the pages that carry guards worth rendering — the
  // onboarding page, public first-visit guide and timetable selector — so rendering/redirect
  // tests can import them; pure lib modules keep the plain JS loader.
  oxc: {
    lang: 'jsx',
    jsx: { runtime: 'automatic' },
    include: /(?:components\/.*|app\/(?:page|(?:onboarding|guide|timetable(?:\/\[division\])?|\(shell\)\/\(public\)\/.*|\(shell\)\/\(app\)\/explore)\/page)|app\/api\/public\/.*\/route)\.jsx?$/,
    exclude: [],
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{js,mjs}'],
    globals: false,
    reporters: 'default',
  },
  resolve: {
    alias: [
      { find: '@/compat/next', replacement: path.resolve(process.cwd(), 'src/compat/next') },
      // next/* → behaviour-preserving compat modules (mirrors vite.config.ts),
      // so tests exercise the same code that ships. Order: specific first.
      { find: 'next/font/local', replacement: path.resolve(process.cwd(), 'src/compat/next/font-local.ts') },
      { find: 'next/link', replacement: path.resolve(process.cwd(), 'src/compat/next/link.tsx') },
      { find: 'next/navigation', replacement: path.resolve(process.cwd(), 'src/compat/next/navigation.ts') },
      { find: 'next/cache', replacement: path.resolve(process.cwd(), 'src/compat/next/cache.ts') },
      { find: 'next/headers', replacement: path.resolve(process.cwd(), 'src/compat/next/headers.ts') },
      { find: 'next/server', replacement: path.resolve(process.cwd(), 'src/compat/next/server.ts') },
      { find: 'next/dynamic', replacement: path.resolve(process.cwd(), 'src/compat/next/dynamic.tsx') },
      { find: 'next/image', replacement: path.resolve(process.cwd(), 'src/compat/next/image.tsx') },
      { find: 'next/og', replacement: path.resolve(process.cwd(), 'src/compat/next/og.tsx') },
      { find: '@', replacement: path.resolve(process.cwd()) },
      // `server-only` intentionally throws outside a React Server environment.
      // Unit tests exercise server-side logic in plain Node, so alias it away.
      { find: 'server-only', replacement: path.resolve(process.cwd(), 'tests/helpers/server-only-stub.js') },
    ],
  },
});
