import { createFileRoute, notFound } from '@tanstack/react-router';
import { requireUser } from '@/lib/auth/session';
import { getServerClient } from '@/lib/supabase/server';
import { UUID_REGEX } from '@/lib/constants';
import { Card, Notice, PageHeader } from '@/components/ui';
import { FilterDisclosure } from '@/components/filters/FilterDisclosure';
import { ActionForm } from '@/components/forms/ActionForm';
import { markPaymentReviewed } from '@/lib/actions/event-payments';
import { shellLoader, Shell } from '@/src/shell';
import { publicHead } from '@/src/compat/head';

/** Event payments (organizer, test mode). Port of `app/(shell)/(app)/campus/events/[id]/payments/page.js`. */
const VALID = ['pending', 'failed', 'confirmed', 'refund_required'];

export const Route = createFileRoute('/campus/events/$id/payments')({
  beforeLoad: ({ params }) => {
    if (!UUID_REGEX.test(params.id)) throw notFound();
  },
  loader: shellLoader({
    gate: true,
    data: async ({ params, search }) => {
      await requireUser();
      const id = params.id;
      const db = await getServerClient();
      const { data: allowed, error: accessError } = await db.rpc('has_event_permission', { p_event: id, p_permission: 'view_payments' });
      if (accessError || !allowed) throw notFound();
      const [{ data, error }, { data: canManage }] = await Promise.all([
        db.rpc('event_payment_admin_list', { p_event: id }),
        db.rpc('has_event_permission', { p_event: id, p_permission: 'manage_payments' }),
      ]);
      const filter = String(search.status || 'all');
      const selected = VALID.includes(filter) ? filter : 'all';
      const rows = (data || []).filter((row) => selected === 'all' || row.outcome === selected);
      return { id, selected, rows, error: Boolean(error), canManage: Boolean(canManage) };
    },
  }),
  head: () => publicHead({ title: 'Event payments' }),
  component: EventPaymentsPage,
});

function EventPaymentsPage() {
  const data = Route.useLoaderData();
  const frame = data.frame;
  const { id, selected, rows, error, canManage } = data;
  return (
    <Shell frame={frame}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Event payments" back={{ href: `/campus/events/${id}`, label: 'Event' }} />
        <Notice tone="warning">Test mode only. Refund-required entries need manual investigation; no refund is issued here.</Notice>
        <Card className="flex flex-col gap-3 p-4">
          <FilterDisclosure active={selected !== 'all'}>
            <form><label>Status <select name="status" defaultValue={selected} className="control control-select"><option value="all">All</option>{VALID.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select></label> <button className="btn btn-secondary btn-sm">Filter</button></form>
          </FilterDisclosure>
          {error ? (
            <Notice tone="warning">Payment records unavailable.</Notice>
          ) : rows.length ? (
            rows.map((row) => (
              <div key={row.payment_id || row.ticket_id} className="border-b py-2 text-sm">
                <strong>{row.outcome.replaceAll('_', ' ')}</strong> · ₹{(row.amount_paise / 100).toFixed(2)} {row.currency}
                <br />
                Order {row.order_id || 'not bound'} · Payment {row.payment_id || 'not received'}
                <br />
                Registration {row.ticket_id} · {row.provider_status} · {row.reason || 'No exception'} · {row.registration_status} · Review: {row.reconciliation_status || 'not applicable'}
                {canManage && row.outcome === 'refund_required' && row.reconciliation_status === 'open' ? (
                  <ActionForm
                    action={markPaymentReviewed}
                    hidden={{ event_id: id, payment_id: row.payment_id }}
                    submitLabel="Mark reviewed (not refunded)"
                    successMessage="Marked reviewed; refund is not automatic."
                    fields={[]}
                  />
                ) : null}
              </div>
            ))
          ) : (
            <p className="text-sm">No payment records match this filter.</p>
          )}
        </Card>
      </div>
    </Shell>
  );
}
