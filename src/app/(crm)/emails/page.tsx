import EmailsForm from "@/components/EmailsForm";
import { PageHeader } from "@/components/ui";
import { getSettings } from "@/modules/settings/service";

export default async function EmailsPage() {
  const s = await getSettings();
  return (
    <>
      <PageHeader
        title="Emails"
        description="Edit every client-facing message and the contract/invoice documents sent to won clients."
      />
      <EmailsForm s={s} />
    </>
  );
}
