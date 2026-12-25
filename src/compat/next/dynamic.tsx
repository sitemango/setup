/**
 * next/dynamic → React.lazy + Suspense.
 *
 * `dynamic(() => import('./X').then(m => m.X), { loading, ssr })` becomes a
 * lazily-imported component wrapped in `<Suspense fallback={loading}>`.
 * `ssr: false` renders the fallback on the server and mounts the component
 * after hydration — reproduced by rendering only the fallback until the
 * client has hydrated.
 */
import { Suspense, lazy, useEffect, useState, type ComponentType, type ReactNode } from 'react';

type Options = {
  loading?: ReactNode | ComponentType;
  ssr?: boolean;
  options?: { loading?: ReactNode | ComponentType };
};

export default function dynamic(factory, options: Options = {}) {
  const Component = lazy(factory);
  const ssr = options.ssr !== false;
  const fallback =
    options.loading ?? options.options?.loading ?? null;

  function DynamicWrapper(props) {
    // Hooks must run unconditionally on every render, so the mount state is
    // tracked even for `ssr: true` (where it is simply never consulted).
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    if (ssr) {
      return (
        <Suspense fallback={fallback}>
          <Component {...props} />
        </Suspense>
      );
    }
    // ssr: false — server renders the fallback; the real component mounts
    // once the browser has taken over.
    if (!mounted) {
      return typeof fallback === 'function' ? <fallback {...props} /> : <>{fallback}</>;
    }
    return (
      <Suspense fallback={fallback}>
        <Component {...props} />
      </Suspense>
    );
  }
  DynamicWrapper.displayName = 'Dynamic';
  return DynamicWrapper;
}
