import { notFound } from "next/navigation";
import { getBusiness } from "@/modules/businesses/service";
import { getDemoBySlug } from "@/modules/demos/service";
import { resolveDraftModel } from "@/modules/demos/content";
import ContentEditor from "@/components/ContentEditor";
import { PageHeader } from "@/components/ui";

export default async function ContentEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const businessId = Number(id);
  if (!Number.isInteger(businessId)) notFound();
  const data = await getBusiness(businessId);
  if (!data?.demo) notFound();
  const demo = data.demo;
  // getDemoBySlug to ensure latest
  const fresh = await getDemoBySlug(demo.slug);
  if (!fresh) notFound();
  const model = resolveDraftModel(fresh);

  return (
    <>
      <PageHeader title={`Edit site content — ${data.business.name}`} description="Changes auto-save. Publish to make them live." />
      <ContentEditor siteId={fresh.id} model={model} initialPatch={fresh.contentPatch ?? null} />
    </>
  );
}