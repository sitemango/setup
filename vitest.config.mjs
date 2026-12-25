import { defineConfig } from 'vitest/config';
import { transformWithOxc } from 'vite';
import path from 'node:path';

// The app writes JSX in .js files (the Next.js convention used throughout
// app/ and components/). Vite 8's oxc transform derives the parser language
// from the file extension, so it cannot parse JSX inside .js. This plugin —
// the same one vite.config.ts uses for the app build — runs before vite:oxc
// and performs the identical JSX transform (automatic React runtime,
// sourcemaps) with the jsx parser language selected explicitly. Files without
// JSX are left untouched; .ts/.tsx files (including the next/* compat shims)
// keep Vite's default oxc handling, which infers the TypeScript language
// from the extension.
function jsxInJsPlugin() {
  const jsxish = /<[A-Za-z_$][\w$.-]*(?:\s[^<>]*>|\/>|>)/;
  return {
    name: 'campusplus:jsx-in-js',
    enforce: 'pre',
    async transform(code, id) {
      if (!/\.js(\?|$)/.test(id)) return;
      if (id.includes('node_modules')) return;
      if (!jsxish.test(code)) return;
      const opts = {
        jsx: { runtime: 'automatic' },
        sourceType: 'module',
        sourcemap: true,
        lang: 'jsx',
      };
      try {
        const result = await transformWithOxc(code, id, opts);
        return { code: result.code, map: result.map };
      } catch (jsxError) {
        // Not JSX after all (e.g. a `<` comparison that matched the heuristic):
        // verify it parses as plain JS and let the pipeline continue as-is.
        try {
          await transformWithOxc(code, id, { sourceType: 'module', sourcemap: false, lang: 'js' });
          return;
        } catch {
          throw jsxError;
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [jsxInJsPlugin()],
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
