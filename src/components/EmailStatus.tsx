import { fmtDate } from "./ui";

interface EmailStatusProps {
  status: "sent" | "failed";
  openedAt?: Date | string | null;
  openCount?: number | null;
}

/** Shared badge so open tracking is visible everywhere email logs appear. */
export default function EmailStatus({ status, openedAt, openCount = 0 }: EmailStatusProps) {
  const opened = status === "sent" && Boolean(openedAt);
  const label = opened ? "Opened" : status === "sent" ? "Sent" : "Failed";
  const classes = opened
    ? "bg-sky-100 text-sky-700"
    : status === "sent"
      ? "bg-emerald-100 text-emerald-700"
      : "bg-red-100 text-red-700";

  return (
    <div>
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${classes}`}>{label}</span>
      {opened && (
        <div className="mt-1 text-xs text-slate-500">
          {fmtDate(openedAt)}
          {(openCount ?? 0) > 1 ? ` · ${openCount} opens` : ""}
        </div>
      )}
    </div>
  );
}
