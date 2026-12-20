import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Business } from "@/db/schema";
import { buildSiteModel } from "@/modules/demos/build-model";
import { getTemplate } from "@/modules/templates/service";
import Site from "@/site-renderer/Site";
import ModulesEnhancer from "@/site-renderer/ModulesEnhancer";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ templateId: string }> };

export const metadata: Metadata = {
  title: "Template preview",
  robots: { index: false, follow: false },
};

/** Renders a template with sample CRM data so you can review it before using it. */
export default async function TemplatePreviewPage({ params }: Props) {
  const { templateId } = await params;
  const template = await getTemplate(templateId);
  if (!template) notFound();

  const label = template.categories[0]?.label ?? template.name.split("—")[0].trim();
  const sample: Business = {
    id: 0,
    name: `Riverside ${label.split("/")[0].trim()}`,
    category: template.categories[0]?.slug ?? "general",
    contactName: "Alex",
    email: "hello@example.com",
    phone: "0117 496 0123",
    website: "",
    address: "12 High Street",
    city: "Bristol",
    region: "",
    postcode: "BS1 4DJ",
    country: "United Kingdom",
    tagline: "",
    description: "",
    services: [],
    hours: "",
    facebook: "",
    instagram: "",
    status: "lead",
    notes: "",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastFollowUpAt: null,
    followUpCount: 0,
    emailOptedOutAt: null,
  };
  const model = buildSiteModel(sample, template, label);
  return (
    <>
      <Site
      model={model}
      status="demo"
      url={`/sites/preview/${templateId}`}
      agency={{ name: "Template preview", email: "" }}
    />
      <ModulesEnhancer />
    </>
  );
}
