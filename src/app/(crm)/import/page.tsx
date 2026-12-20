import ImportForm from "@/components/ImportForm";
import { Card, PageHeader } from "@/components/ui";
import { listCategories } from "@/modules/templates/service";

export default async function ImportPage() {
  const cats = await listCategories();
  return (
    <>
      <PageHeader
        title="Import businesses"
        description="Upload or paste a list of companies. Review possible duplicates and multiple email addresses before anything is added to the CRM."
      />
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card title="Your list">
          <ImportForm />
        </Card>
        <div className="space-y-6">
          <Card title="Supported columns">
            <p className="text-sm text-slate-600">
              A header row is recommended. Recognised columns:
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              <code>name</code> (or company), <code>category</code> (or type), <code>email</code>, <code>phone</code>,{" "}
              <code>contact</code>, <code>website</code>, <code>address</code>, <code>city</code>, <code>state</code>,{" "}
              <code>postcode</code>, <code>country</code>, <code>services</code> (separate with ; ), <code>description</code>,{" "}
              <code>tagline</code>, <code>hours</code>, <code>facebook</code>, <code>instagram</code>, <code>notes</code>.
            </p>
            <p className="mt-3 text-xs text-slate-500">
              No header? Columns are read as: name, type, email, phone, city. Comma, tab and semicolon separators all work.
            </p>
            <p className="mt-3 text-xs text-slate-500">
              If a cell contains several email addresses, quote the cell and separate the addresses with semicolons. The review step will ask which one to use.
            </p>
          </Card>
          <Card title="Matched business types">
            <p className="mb-2 text-xs text-slate-500">
              Free text such as “Hairdressers” or “Estate agent” is matched to one of these (or its aliases). Anything unmatched uses the General template.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {cats.map((c) => (
                <span key={c.slug} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{c.label}</span>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
