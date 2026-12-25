import { defineConfig, loadEnv, transformWithOxc } from 'vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import path from 'node:path';

// The application writes JSX in .js files (the Next.js convention used
// throughout components/ and app/). Vite 8's oxc transform enables the JSX
// parser only for .jsx/.tsx (it derives the parser language from the file
// extension), so a plain oxc config cannot parse JSX inside .js. This plugin
// runs before vite:oxc and performs the identical JSX transform (automatic
// React runtime, dev refresh, sourcemaps) with the jsx parser language
// selected explicitly. Files without JSX are left untouched.
function jsxInJsPlugin() {
  const jsxish = /<[A-Za-z_$][\w$.-]*(?:\s[^<>]*>|\/>|>)/;
  return {
    name: 'campusplus:jsx-in-js',
    enforce: 'pre',
    async transform(code, id) {
      if (!/\.js(\?|$)/.test(id)) return;
      if (id.includes('node_modules')) return;
      if (!jsxish.test(code)) return;
      const isClientDev =
        this.environment?.consumer === 'client' && this.environment.mode === 'development';
      const opts = {
        jsx: { runtime: 'automatic', development: isClientDev, refresh: isClientDev },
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

/**
 * Campus+ — Vite configuration (TanStack Start build).
 *
 * Replaces next.config.mjs. The security headers, service-worker headers and
 * other per-path response headers that Next emitted from `next.config.mjs` are
 * applied by the server entry wrapper (`src/server/headers.ts`) instead, so the
 * exact header table in docs/SECURITY.md §8 travels with the deployment.
 */

// The client dependency scan (optimizeDeps) crawls the app source with its
// own rolldown pipeline, which also derives the parser language from the file
// extension and therefore cannot parse JSX inside .js. It does accept
// rolldown plugins through optimizeDeps.rolldownOptions.plugins — this one
// performs the same JSX transform before the scanner's native transform.
function jsxInJsScanPlugin() {
  const jsxish = /<[A-Za-z_$][\w$.-]*(?:\s[^<>]*>|\/>|>)/;
  return {
    name: 'campusplus:scan-jsx-in-js',
    transform: {
      filter: { id: /\.js$/ },
      handler: async (code, id) => {
        if (id.includes('node_modules')) return;
        if (!jsxish.test(code)) return;
        const result = await transformWithOxc(code, id, {
          jsx: { runtime: 'automatic', development: true },
          sourceType: 'module',
          sourcemap: false,
          lang: 'jsx',
        });
        return { code: result.code, map: null };
      },
    },
  };
}

// Public, browser-visible values. Next inlined these into the client bundle at
// build time; Vite does the same through `define` below, using the same
// variable names so .env.example, check:env and Vercel configuration are
// unchanged. Values absent at build time become '' and the app's existing
// readPublic() normaliser treats them as "not configured" (it boots to
// /setup, exactly as before).
function publicDefines(env: Record<string, string>) {
  const pick = (name: string) => JSON.stringify(env[name] ?? '');
  return {
    'process.env.NEXT_PUBLIC_SUPABASE_URL': pick('NEXT_PUBLIC_SUPABASE_URL'),
    'process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY': pick('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    'process.env.NEXT_PUBLIC_KLIPY_APP_KEY': pick('NEXT_PUBLIC_KLIPY_APP_KEY'),
    'process.env.NEXT_PUBLIC_PLATFORM_NAME': pick('NEXT_PUBLIC_PLATFORM_NAME'),
    'process.env.NEXT_PUBLIC_COLLEGE_NAME': pick('NEXT_PUBLIC_COLLEGE_NAME'),
    'process.env.NEXT_PUBLIC_LEGAL_CONTACT_EMAIL': pick('NEXT_PUBLIC_LEGAL_CONTACT_EMAIL'),
    'process.env.NEXT_PUBLIC_TRENDING_WINDOW_HOURS': pick('NEXT_PUBLIC_TRENDING_WINDOW_HOURS'),
    'process.env.NEXT_PUBLIC_TRENDING_FULL_SCALE': pick('NEXT_PUBLIC_TRENDING_FULL_SCALE'),
    'process.env.NEXT_PUBLIC_LOCAL_PREVIEW': pick('NEXT_PUBLIC_LOCAL_PREVIEW'),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const define = publicDefines(env);

  return {
    root: process.cwd(),
    // The live preview proxies the dev server under a `*.e2b.app` host, and
    // Vite 8's host check (server.allowedHosts) 403s any host it doesn't
    // recognise. Allow any e2b preview subdomain (robust across sandbox IDs)
    // so the browser preview and its HMR socket connect through the proxy.
    server: {
      allowedHosts: ['.e2b.app'],
    },
    resolve: {
      alias: [
        // The application was written against Next.js. These aliases map every
        // `next/*` import to a behaviour-preserving compat module (see
        // src/compat/next/), so the existing component and lib code ports
        // without touching its imports. Order matters: more specific first.
        //
        // `server-only` → a no-op. The real package throws unless the
        // `react-server` export condition is active (RSC only); TanStack Start
        // never sets it, so it would break SSR. The server-only guarantee is
        // enforced by import-protection instead (see src/compat/server-only.js).
        { find: 'server-only', replacement: path.resolve(process.cwd(), 'src/compat/server-only.js') },
        { find: '@/compat/next', replacement: path.resolve(process.cwd(), 'src/compat/next') },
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
      ],
    },
    define: {
      // `define` applies to every environment; the server environment reads
      // the same values from the real process.env at runtime, so static
      // substitution of identical literals changes nothing on the server.
      ...define,
      'process.env.NODE_ENV': JSON.stringify(mode === 'production' ? 'production' : 'development'),
    },
    build: {
      sourcemap: false,
    },
    optimizeDeps: {
      rolldownOptions: {
        plugins: [jsxInJsScanPlugin()],
      },
    },
    plugins: [
      jsxInJsPlugin(),
      tanstackStart({
        // Paths are relative to srcDirectory (src/).
        router: {
          routesDirectory: 'routes',
          generatedRouteTree: 'routeTree.gen.ts',
        },
        // Build-time import protection: these files (or anything that imports
        // them) must never reach the client bundle. This is the Start
        // equivalent of the `import 'server-only'` guard plus the
        // "no secrets in the browser bundle" release check.
        importProtection: {
          enabled: true,
          // behavior: 'mock' — a server-only module (auto-detected via
          // `import 'server-only'`, or a `*.server.*` file, or a
          // `@tanstack/react-start/server` import) that is reachable from an
          // isomorphic route is stubbed in the client bundle instead of
          // failing the build. Route loaders only ever EXECUTE on the server
          // (Start runs them there for SSR and for client-side navigations), so
          // the client stub is never invoked. This mirrors Next.js RSC, where
          // server components/`server-only` modules are stripped from the
          // client graph. It is the one setting that lets this codebase's large
          // server-only lib surface port without hand-wrapping every module.
          behavior: 'mock',
          server: {
            // Conventions + the request/edge server layer. Files listed here are
            // excluded from BOTH bundles (mocked), so only put here things that
            // should never run anywhere. The 57 lib modules that do
            // `import 'server-only'` are detected automatically (real in the
            // server, mocked in the client) and must NOT be listed here — doing
            // so would mock them out of the server build too and break SSR.
            // The next/* compat shims are likewise `import 'server-only'`
            // (see each file) and are handled by auto-detection.
            files: [
              // NOTE: do NOT list '**/*.server.*' here. `server.files` excludes a
              // module from BOTH bundles (it is mocked out of the server build too),
              // which breaks SSR for any `*.server.*` module that legitimately runs
              // on the server — e.g. lib/config.server.js. Such modules carry
              // `import 'server-only'`, so they are auto-detected and mocked in the
              // *client* bundle without needing to be listed here (keeping them out
              // of the server graph is what makes SSR work).
              'src/server/**',
            ],
          },
        }
      }),
      // React Fast Refresh + refresh-wrapper for the client. The JSX transform
      // itself for .js files is done by jsxInJsPlugin above (vite:oxc cannot
      // parse JSX in .js); this plugin supplies the refresh runtime and the
      // component wrapper for HMR.
      viteReact({
        include: /\.(js|jsx|ts|tsx)$/,
      }),
    ],
  };
});
