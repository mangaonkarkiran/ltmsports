"use client";

import { useState, useTransition } from "react";

import { cancelReorderReminderAction } from "@/app/actions/support";

export function CancelReminderButton({ reminderId }: { reminderId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => {
          const result = await cancelReorderReminderAction(reminderId);
          setMessage(result.message);
        })}
        className="rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-secondary disabled:opacity-50"
      >
        {pending ? "Cancelling…" : "Cancel reminder"}
      </button>
      {message ? <p aria-live="polite" className="mt-1 text-xs text-muted-foreground">{message}</p> : null}
    </div>
  );
}
