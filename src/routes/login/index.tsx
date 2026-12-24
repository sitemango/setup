import { createFileRoute, redirect } from '@tanstack/react-router';
import '@/app/styles/login.css';
import '@/app/styles/lumen.css';
import '@/app/styles/aurora.css';
import '@/app/styles/liquid-glass.css';
import { getCurrentUser } from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/config';
import { describeAuthError, safeNextPath } from '@/lib/auth/oauth';
import { ROUTES } from '@/lib/constants';
import { Icon } from '@/components/ui/icons';
import { Notice } from '@/components/ui';
import { BrandLockup } from '@/components/brand/Brand';
import { IndependenceNotice } from '@/components/brand/IndependenceNotice';
import { LoginForm } from '@/components/auth/LoginForm';
import { GhostScene } from '@/components/atmosphere/GhostScene';
import { publicHead } from '@/src/compat/head';

/**
 * Sign-in (spec §7). Google OAuth only. Port of `app/login/page.js` (+ the
 * `app/login/layout.js` poster-face wrapper, whose `next/font/local` is
 * replaced by CSS in this build). Standalone page: no app shell.
 *
 * `/auth/callback` sends failures back here as `?error=<code>`; old one-time
 * code links arrive as `?notice=google`. Unconfigured Supabase bounces to
 * `/setup`; an authenticated user bounces home (or to onboarding while their
 * profile is pending). Redirects run in `beforeLoad`; the search-driven
 * `next`/`error`/`notice` are read in the component.
 */
export const Route = createFileRoute('/login/')({
  beforeLoad: async () => {
    if (!isSupabaseConfigured()) throw redirect({ to: '/setup', statusCode: 307 });
    const user = await getCurrentUser();
    if (user && !user.needsProfileSetup) throw redirect({ to: ROUTES.home, statusCode: 307 });
    if (user && user.needsProfileSetup) throw redirect({ to: '/onboarding', statusCode: 307 });
  },
  head: () => publicHead({ title: 'Sign in' }),
  component: LoginPage,
});

function LoginPage() {
  const search = Route.useSearch() as Record<string, string | undefined>;
  const next = safeNextPath(search.next);
  const callbackError = describeAuthError(search.error);
  const notice =
    search.notice === 'google'
      ? 'Campus+ now signs in with Google. Use the button below with your @pccoepune.org account.'
      : null;

  return (
    <div className="login-stage cinematic-stage min-h-svh">
      <GhostScene />
      <div className="login-vignette" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex min-h-svh w-full max-w-lg flex-col justify-center px-5 py-10 sm:py-14">
        <span className="login-cta-scrim" aria-hidden="true" />
        <div className="login-intro login-sky flex flex-col items-start">
          <BrandLockup href="/" size="lg" className="login-halo w-fit" wordClass="text-[1.3125rem]" markPriority />
          <p className="t-label mt-6">Unofficial student project</p>
          <h1 className="login-title mt-3">
            <span className="login-title-line">The campus,</span>
            <span className="login-title-line login-title-accent">in one place</span>
          </h1>
          <span className="login-rule" aria-hidden="true" />
          <p className="t-secondary mt-3 max-w-md">
            Sign in with your PCCOE Google account. There is no password and no code to remember.
          </p>
        </div>

        <div className="mt-7">
          <LoginForm next={next}>
            {callbackError ? (
              <Notice tone="danger" icon="flag">
                {callbackError}
              </Notice>
            ) : null}
            {notice ? (
              <Notice tone="accent" icon="sparkle">
                {notice}
              </Notice>
            ) : null}
          </LoginForm>
        </div>

        <IndependenceNotice className="login-intro mt-6" />

        <ul className="login-intro login-sky mt-9 flex flex-col gap-2.5 text-[0.8125rem] text-muted">
          <li className="flex items-start gap-2.5">
            <span className="login-fact">
              <Icon name="mail" size={15} />
            </span>
            <span>
              Only <span className="font-semibold text-ink">@pccoepune.org</span> accounts can sign in.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="login-fact">
              <Icon name="lock" size={15} />
            </span>
            <span>Your email stays private. Other students only ever see your @username.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="login-fact">
              <Icon name="users" size={15} />
            </span>
            <span>Posts, discussions, communities and messages in one place.</span>
          </li>
        </ul>

        <p className="login-intro login-sky mt-8 text-2xs leading-relaxed text-muted">
          By continuing you agree to keep the space respectful and to follow the{' '}
          <a href="/rules" className="font-semibold text-ink underline">
            community rules
          </a>
          .
        </p>
      </div>
    </div>
  );
}
