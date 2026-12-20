"use client";

import { sendWonEmailAction } from "@/modules/outreach/actions";
import { btn } from "./ui";
import ActionButton from "./ActionButton";

export default function SendWonEmailButton({
  businessId,
  disabled,
}: {
  businessId: number;
  disabled: boolean;
}) {
  return (
    <ActionButton
      className={btn.secondary}
      label="Send contract & invoice"
      pendingLabel="Sending…"
      action={() => sendWonEmailAction(businessId)}
      disabled={disabled}
      title={disabled ? "Re-enable email on the business record first." : undefined}
      confirm="Send the contract and invoice PDFs to this client now?"
    />
  );
}
