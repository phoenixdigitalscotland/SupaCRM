"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action-result";

/** Runs a server action, shows a spinner label while pending and the result afterwards. */
export default function ActionButton({
  action,
  label,
  pendingLabel = "Working…",
  className,
  confirm,
  onDone,
  disabled = false,
  title,
}: {
  action: () => Promise<ActionResult>;
  label: string;
  pendingLabel?: string;
  className: string;
  confirm?: string;
  onDone?: (r: ActionResult) => void;
  disabled?: boolean;
  title?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={className}
        disabled={disabled || pending}
        title={title}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => {
            const r = await action();
            setResult(r);
            onDone?.(r);
          });
        }}
      >
        {pending ? pendingLabel : label}
      </button>
      {result && !pending && (
        <span className={`max-w-xs text-xs ${result.ok ? "text-emerald-700" : "text-red-600"}`}>{result.message}</span>
      )}
    </span>
  );
}
