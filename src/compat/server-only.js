/**
 * Build-time stand-in for the `server-only` npm package.
 *
 * The real package gates on the `react-server` export condition: it is a
 * no-op inside a React Server Component build and throws everywhere else.
 * TanStack Start (without RSC) never activates the `react-server` condition,
 * so importing the real package throws on the *server* too — breaking SSR.
 *
 * Vite aliases `server-only` → this module (see vite.config.ts), so the import
 * resolves to a harmless no-op in both the client and server bundles. The
 * "this module is server-only" guarantee is provided by the import-protection
 * plugin instead: a file that imports `server-only` is auto-detected as
 * server-only and stubbed out of the client bundle (behavior: 'mock').
 *
 * Vitest uses its own stub (tests/helpers/server-only-stub.js) for unit tests.
 */
export {};
