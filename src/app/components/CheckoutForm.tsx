"use client";

import { ArrowRight, CreditCard, Loader2, ShieldCheck } from "lucide-react";
import Script from "next/script";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";

import { checkoutAction, completeRazorpayCheckout, type CheckoutDetails, type CheckoutState } from "@/app/actions/checkout";
import { formatPrice } from "@/lib/store/format";

const initialState: CheckoutState = { message: "" };

interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
}

interface RazorpayPaymentResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: {
      key: string;
      amount: number;
      currency: string;
      name: string;
      description: string;
      order_id: string;
      prefill: { name: string; email: string; contact: string };
      handler: (response: RazorpayPaymentResponse) => void | Promise<void>;
      modal: { ondismiss: () => void };
    }) => {
      open: () => void;
      on: (event: string, callback: (response: { error?: { description?: string } }) => void) => void;
    };
  }
}

function Field({
  name,
  label,
  type = "text",
  autoComplete,
  required = true,
  error,
  defaultValue,
}: {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  error?: string[];
  defaultValue?: string;
}) {
  const errorId = `${name}-error`;
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className="mt-1 h-12 w-full rounded-md border border-border bg-secondary px-3 outline-none focus:border-primary"
      />
      {error ? <span id={errorId} className="mt-1 block text-xs text-destructive">{error[0]}</span> : null}
    </label>
  );
}

function RazorpayPaymentPanel({
  checkout,
  razorpay,
  onBack,
}: {
  checkout: CheckoutDetails;
  razorpay: NonNullable<CheckoutState["razorpay"]>;
  onBack: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function openPayment() {
    if (!window.Razorpay) {
      setMessage("Razorpay Checkout did not load. Check your connection and try again.");
      return;
    }
    setMessage("");
    const widget = new window.Razorpay({
      key: razorpay.keyId,
      amount: razorpay.amount,
      currency: razorpay.currency,
      name: "LTM Sports",
      description: "Order payment",
      order_id: razorpay.id,
      prefill: { name: checkout.guestName, email: checkout.guestEmail, contact: checkout.guestPhone },
      handler: (response) => {
        startTransition(async () => {
          try {
            await completeRazorpayCheckout({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
              amount: razorpay.amount,
              expiresAt: razorpay.expiresAt,
              sessionToken: razorpay.sessionToken,
              checkout,
            });
          } catch (error) {
            setMessage(error instanceof Error ? error.message : "Could not verify your Razorpay payment.");
          }
        });
      },
      modal: { ondismiss: () => undefined },
    });
    widget.on("payment.failed", (response) => {
      setMessage(response.error?.description ?? "Payment was not completed. Please try again.");
    });
    widget.open();
  }

  return (
    <div className="space-y-5 rounded-lg border border-border bg-card p-5 sm:p-7">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <div className="flex items-center gap-2">
        <CreditCard className="text-primary" size={22} />
        <h2 className="font-[var(--font-barlow)] text-2xl font-bold uppercase">Razorpay payment</h2>
        <span className="ml-auto rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">Test mode</span>
      </div>
      <dl className="rounded-md border border-border bg-secondary/50 p-4 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Payment order</dt><dd className="font-mono text-xs">{razorpay.id}</dd></div>
        <div className="mt-2 flex justify-between border-t border-border pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatPrice(razorpay.amount)}</dd></div>
      </dl>
      <p className="rounded-md bg-amber-500/10 p-3 text-xs text-amber-100">Razorpay Test Mode: use a provider test payment method. No live charge is made.</p>
      <p aria-live="polite" className="text-sm text-destructive">{message}</p>
      <button type="button" onClick={openPayment} disabled={pending} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-50">
        {pending ? <><Loader2 size={16} className="animate-spin" /> Processing payment…</> : <><ShieldCheck size={16} /> Pay with Razorpay ({formatPrice(razorpay.amount)})</>}
      </button>
      <button type="button" onClick={onBack} disabled={pending} className="w-full text-center text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50">
        Change details
      </button>
    </div>
  );
}

export function CheckoutForm({ addresses = [], user }: { addresses?: SavedAddress[]; user: { name: string; email: string } }) {
  const [state, formAction, pending] = useActionState(checkoutAction, initialState);
  const [selectedId, setSelectedId] = useState<string>(() => addresses[0]?.id ?? "");
  const [showDetails, setShowDetails] = useState(false);
  const lastPaymentOrderId = useRef<string | undefined>(undefined);
  const selected = addresses.find((address) => address.id === selectedId);

  useEffect(() => {
    if (state.razorpay?.id !== lastPaymentOrderId.current) {
      lastPaymentOrderId.current = state.razorpay?.id;
      setShowDetails(false);
    }
  }, [state.razorpay?.id]);

  if (state.stage === "payment" && state.checkout && state.razorpay && !showDetails) {
    return <RazorpayPaymentPanel checkout={state.checkout} razorpay={state.razorpay} onBack={() => setShowDetails(true)} />;
  }

  return (
    <form action={formAction} className="space-y-5 rounded-lg border border-border bg-card p-5 sm:p-7">
      <input type="hidden" name="phase" value="details" />
      {addresses.length > 0 && (
        <div>
          <h2 className="font-[var(--font-barlow)] text-2xl font-bold uppercase">Saved addresses</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setSelectedId("")} className={`h-9 rounded-md border px-3 text-xs font-semibold ${selectedId === "" ? "border-primary text-primary" : "border-border text-muted-foreground hover:bg-secondary"}`}>
              Enter new address
            </button>
            {addresses.map((address) => (
              <button key={address.id} type="button" onClick={() => setSelectedId(address.id)} className={`h-9 rounded-md border px-3 text-xs font-semibold ${selectedId === address.id ? "border-primary text-primary" : "border-border text-muted-foreground hover:bg-secondary"}`}>
                {address.label || `${address.city} address`}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <h2 className="font-[var(--font-barlow)] text-2xl font-bold uppercase">Contact details</h2>
        <div key={`contact-${selectedId}`} className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field name="guestName" label="Full name" autoComplete="name" error={state.errors?.guestName} defaultValue={selected?.fullName ?? user.name} />
          <Field name="guestEmail" label="Email" type="email" autoComplete="email" error={state.errors?.guestEmail} defaultValue={user.email} />
          <Field name="guestPhone" label="Phone" type="tel" autoComplete="tel" error={state.errors?.guestPhone} defaultValue={selected?.phone} />
        </div>
      </div>
      <div className="border-t border-border pt-5">
        <h2 className="font-[var(--font-barlow)] text-2xl font-bold uppercase">Delivery address</h2>
        <div key={`address-${selectedId}`} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field name="addressLine1" label="Address line 1" autoComplete="address-line1" error={state.errors?.addressLine1} defaultValue={selected?.addressLine1} /></div>
          <div className="sm:col-span-2"><Field name="addressLine2" label="Address line 2 (optional)" autoComplete="address-line2" required={false} error={state.errors?.addressLine2} defaultValue={selected?.addressLine2} /></div>
          <Field name="city" label="City" autoComplete="address-level2" error={state.errors?.city} defaultValue={selected?.city} />
          <Field name="state" label="State" autoComplete="address-level1" error={state.errors?.state} defaultValue={selected?.state} />
          <Field name="postalCode" label="PIN code" autoComplete="postal-code" error={state.errors?.postalCode} defaultValue={selected?.postalCode} />
        </div>
      </div>
      <p aria-live="polite" className="text-sm text-destructive">{state.message}</p>
      <button type="submit" disabled={pending} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-50">{pending ? "Reviewing order…" : "Continue to payment"} <ArrowRight size={16} /></button>
      <p className="text-center text-xs text-muted-foreground">Payment is processed by Razorpay Test Mode. Do not enter real card details.</p>
    </form>
  );
}
