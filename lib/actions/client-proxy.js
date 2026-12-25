/**
 * Client-side bridge for the ported Next.js Server Actions.
 *
 * Every other module in this directory is a `'use server'` action module: the
 * functions run with the server Supabase client, `node:crypto` and real
 * environment variables. TanStack Start has no server-action wire protocol, so
 * the client bundle never contains (and never runs) the action bodies.
 * Instead the dev/build pipeline rewrites `@/lib/actions/<module>` imports in
 * the CLIENT bundle to a generated proxy (see `campus:actions-client-proxy` in
 * vite.config.ts); each exported action becomes a function that POSTs the
 * `FormData` to `/api/actions/<module>/<name>`, where the real function runs
 * in the server bundle. The result comes back as the same
 * `{ ok, error, code, details, href }` JSON the client components already
 * consume through `useFormAction` — including file uploads, which travel as
 * the raw multipart body.
 *
 * This file is the one exception in the directory that is safe in the browser
 * (plain `fetch` only); the proxy rewrite deliberately skips it.
 */

const GENERIC_ERROR = 'Something went wrong. Please try again.';

/**
 * Call one action server-side with a `FormData` body.
 *
 * @param {string} module  action module name, as under lib/actions/
 * @param {string} name    exported action function name
 * @param {FormData} formData
 * @returns {Promise<object>} the action's result ({ ok, error?, ... })
 */
export async function callAction(module, name, formData) {
  let res;
  try {
    res = await fetch(
      `/api/actions/${encodeURIComponent(module)}/${encodeURIComponent(name)}`,
      { method: 'POST', body: formData },
    );
  } catch {
    return { ok: false, error: GENERIC_ERROR };
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!data || typeof data !== 'object') {
    return { ok: false, error: GENERIC_ERROR };
  }
  // The endpoint answers with the action's own result on success and with a
  // toActionError() payload ({ ok:false, error, code, details }) when the
  // action threw — the exact shape useFormAction already handles.
  return data;
}

/**
 * Build the per-action proxy a generated module exports.
 *
 * @param {string} module
 * @param {string} name
 * @returns {(formData: FormData) => Promise<object>}
 */
export function createClientAction(module, name) {
  return (formData) => callAction(module, name, formData);
}
