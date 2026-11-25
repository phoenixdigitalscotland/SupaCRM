import BusinessForm from "@/components/BusinessForm";
import { Card, PageHeader } from "@/components/ui";
import { listCategories } from "@/modules/templates/service";

export default async function NewBusinessPage() {
  const categories = await listCategories();
  return (
    <>
      <PageHeader title="Add business" description="Enter what you know — templates fill in the rest when the site is generated." />
      <Card>
        <BusinessForm categories={categories} />
      </Card>
    </>
  );
}
