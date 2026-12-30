"use client";

import { useActionState } from "react";

import {
  createReorderReminderAction,
  createSupportRequestAction,
  type SupportActionState,
} from "@/app/actions/support";

interface SupportRequest {
  id: string;
  requestType: string;
  status: string;
  reason: string;
  createdAt: Date;
}

const initialState: SupportActionState = { message: "" };

export function OrderSupportPanel({
  orderId,
  items,
  requests,
}: {
  orderId: string;
  items: Array<{ id: string; productName: string }>;
  requests: SupportRequest[];
}) {
  const [requestState, requestAction, requestPending] = useActionState(createSupportRequestAction, initialState);
  const [reminderState, reminderAction, reminderPending] = useActionState(createReorderReminderAction, initialState);
  const defaultReminderDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return (
    <section className="mt-8 grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
      <div>
        <h2 className="font-[var(--font-barlow)] text-xl font-bold uppercase">Customer support</h2>
        {requests.length ? (
          <ul className="mt-3 space-y-2 text-sm">
            {requests.map((request) => <li key={request.id} className="rounded-md border border-border p-3"><p className="font-semibold capitalize">{request.requestType.replaceAll("_", " ")} · {request.status.replaceAll("_", " ")}</p><p className="mt-1 text-muted-foreground">{request.reason}</p></li>)}
          </ul>
        ) : <p className="mt-2 text-sm text-muted-foreground">No support requests for this order.</p>}
        <form action={requestAction} className="mt-4 space-y-3">
          <input type="hidden" name="orderId" value={orderId} />
          <label className="block text-xs font-semibold">Request type
            <select name="requestType" className="mt-1 h-10 w-full rounded-md border border-border bg-background px-2">
              <option value="order_help">Order help</option><option value="return">Return</option><option value="refund">Refund</option>
            </select>
          </label>
          <label className="block text-xs font-semibold">Reason
            <textarea name="reason" required minLength={5} maxLength={500} className="mt-1 min-h-20 w-full rounded-md border border-border bg-background p-2" />
          </label>
          <label className="block text-xs font-semibold">Additional details (optional)
            <textarea name="notes" maxLength={1000} className="mt-1 min-h-16 w-full rounded-md border border-border bg-background p-2" />
          </label>
          <p aria-live="polite" className={`text-xs ${requestState.success ? "text-primary" : "text-destructive"}`}>{requestState.message}</p>
          <button disabled={requestPending} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{requestPending ? "Submitting…" : "Submit support request"}</button>
        </form>
      </div>
      <div>
        <h2 className="font-[var(--font-barlow)] text-xl font-bold uppercase">Reorder reminder</h2>
        <p className="mt-2 text-sm text-muted-foreground">Save a reminder locally. No email or notification is sent.</p>
        <form action={reminderAction} className="mt-4 space-y-3">
          <input type="hidden" name="orderId" value={orderId} />
          <label className="block text-xs font-semibold">Product
            <select name="orderItemId" required className="mt-1 h-10 w-full rounded-md border border-border bg-background px-2">
              {items.map((item) => <option key={item.id} value={item.id}>{item.productName}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold">Reminder date
            <input type="date" name="remindAt" min={new Date().toISOString().slice(0, 10)} defaultValue={defaultReminderDate} required className="mt-1 h-10 w-full rounded-md border border-border bg-background px-2" />
          </label>
          <p aria-live="polite" className={`text-xs ${reminderState.success ? "text-primary" : "text-destructive"}`}>{reminderState.message}</p>
          <button disabled={reminderPending} className="rounded-md border border-border px-4 py-2 text-sm font-semibold hover:bg-secondary disabled:opacity-50">{reminderPending ? "Saving…" : "Save reminder"}</button>
        </form>
      </div>
    </section>
  );
}
