import SettingsForm from "@/components/SettingsForm";
import { PageHeader } from "@/components/ui";
import { getSettings } from "@/modules/settings/service";

export default async function SettingsPage() {
  const { smtpPass, ...rest } = await getSettings();
  return (
    <>
      <PageHeader
        title="Settings"
        description="Connect your SMTP provider, set your agency details and control how demo links are generated. Email wording lives in Emails."
      />
      <SettingsForm s={rest} hasPassword={Boolean(smtpPass)} />
    </>
  );
}
