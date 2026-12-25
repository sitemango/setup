import { Card, Notice } from '@/components/ui';
import { EventUserPicker } from '@/components/events/EventUserPicker';
import { EVENT_PERMISSIONS } from '@/lib/events-permissions';

/**
 * Server-side data for the event access panel.
 *
 * Port note: in the original app this was an async Server Component that
 * queried with the server Supabase client passed as a prop. Route components
 * in the TanStack port run in the browser too, so the queries live in the
 * route loader and this component renders the (serializable) result.
 *
 * @param {object} db      server Supabase client (from the route loader)
 * @param {string} eventId
 * @returns {Promise<object>} { error, grants, history }
 */
export async function getEventAccess(db, eventId) {
  const [{ data: grants, error }, history] = await Promise.all([
    db.from('event_rsvp_access').select('user_id,permission,granted_at').eq('event_id', eventId).order('granted_at', { ascending: false }),
    db.rpc('event_permission_history', { p_event: eventId }),
  ]);
  const ids = [...new Set([...(grants || []).map((row) => row.user_id), ...(history.data || []).flatMap((row) => [row.actor_user_id, row.metadata?.user_id])].filter(Boolean))];
  const { data: profiles, error: profilesError } = ids.length
    ? await db.from('public_profiles').select('id,username,display_name').in('id', ids)
    : { data: [], error: null };
  const names = new Map((profiles || []).map((profile) => [profile.id, profile.username]));
  return {
    error: Boolean(error || profilesError || history.error),
    grants: (grants || []).map((grant) => ({
      user_id: grant.user_id,
      permission: grant.permission,
      granted_at: grant.granted_at,
      username: names.get(grant.user_id) || null,
    })),
    history: (history.data || []).map((row) => ({
      created_at: row.created_at,
      actor_username: names.get(row.actor_user_id) || null,
      action: row.action,
      permission: row.metadata?.permission || null,
      target_username: names.get(row.metadata?.user_id) || null,
    })),
  };
}

// Caller renders this only for an owner or Super Admin. The RPC and RLS check
// again independently: rendering this component is not an authorization grant.
export function EventAccess({ data, eventId }) {
  const labels = new Map(EVENT_PERMISSIONS);
  const display = (username) => (username ? `@${username}` : 'Unavailable account');
  return <Card className="flex flex-col gap-3 p-4">
    <h2 className="font-semibold">Event access / team permissions</h2>
    <p className="text-sm text-muted">Search for a Campus+ user and grant or revoke individual capabilities. Only the owner and Super Admin can change access. Capabilities for future features do not enable those features.</p>
    {data.error ? <Notice tone="warning">Team access could not be loaded.</Notice> : data.grants.length ? <ul className="text-sm">{data.grants.map((grant) => <li key={`${grant.user_id}-${grant.permission}`}>{display(grant.username)} · {labels.get(grant.permission) || grant.permission} · granted {new Date(grant.granted_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</li>)}</ul> : <p className="text-sm text-muted">No additional event permissions assigned.</p>}
    {!data.error ? <EventUserPicker eventId={eventId} grants={data.grants} /> : null}
    <h3 className="text-sm font-semibold">Access history</h3>
    {data.error ? null : data.history.length ? <ul className="text-2xs text-muted">{data.history.map((row, index) => <li key={`${row.created_at}-${index}`}>{new Date(row.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} · {display(row.actor_username)} · {row.action.includes('revoked') ? 'revoked' : 'granted'} {labels.get(row.permission) || row.permission} · {display(row.target_username)}</li>)}</ul> : <p className="text-2xs text-muted">No access changes yet.</p>}
  </Card>;
}
