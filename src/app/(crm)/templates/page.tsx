import { AddCategoryForm, AddVariantForm } from "@/components/TemplateForms";
import ConfirmButton from "@/components/ConfirmButton";
import { btn, Card, inputCls, PageHeader } from "@/components/ui";
import {
  deleteCategoryAction,
  deleteTemplateAction,
  setCategoryTemplateAction,
} from "@/modules/templates/actions";
import { listCategories, listTemplates } from "@/modules/templates/service";
import { SiteIcon } from "@/site-renderer/icons";

export default async function TemplatesPage() {
  const [templates, cats] = await Promise.all([listTemplates(), listCategories()]);
  const opts = templates.map((t) => ({ id: t.id, name: t.name }));

  return (
    <>
      <PageHeader
        title="Templates & categories"
        description={`${templates.length} website templates. Each business category is linked to one template — change the link any time and regenerate a site to apply it.`}
      />

      <Card className="mb-6" title="Adding a new template">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>
            <strong>In the UI:</strong> use <em>Create a template variant</em> below to restyle any template (colours, layout, hero image and headline).
          </li>
          <li>
            <strong>In code:</strong> copy a file in <code className="rounded bg-slate-100 px-1">src/templates/definitions/</code>, edit the copy, images and theme, then register it in{" "}
            <code className="rounded bg-slate-100 px-1">src/templates/registry.ts</code>. Its categories appear here automatically.
          </li>
          <li>Link it to categories in the table below. New layouts can be added in <code className="rounded bg-slate-100 px-1">src/site-renderer/</code>.</li>
        </ol>
      </Card>

      <h2 className="mb-3 text-lg font-semibold text-slate-900">Templates</h2>
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {templates.map((t) => {
          const linked = cats.filter((c) => c.templateId === t.id);
          return (
            <article key={t.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div
                className="flex h-24 items-end justify-between p-3"
                style={{ background: `linear-gradient(135deg, ${t.theme.bg}, ${t.theme.surface})`, borderBottom: "1px solid #e2e8f0" }}
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/80 text-slate-800 shadow-sm" aria-hidden="true"><SiteIcon name={t.icon} size={26} /></span>
                <div className="flex gap-1.5" aria-label="Colour palette">
                  {[t.theme.primary, t.theme.accent, t.theme.text].map((c) => (
                    <span key={c} className="h-6 w-6 rounded-full border border-white shadow" style={{ background: c }} />
                  ))}
                </div>
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div>
                  <h3 className="font-semibold text-slate-900">{t.name}</h3>
                  <p className="mt-0.5 text-sm text-slate-500">{t.description}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-semibold capitalize text-indigo-700">{t.layout} layout</span>
                  {t.custom && <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">Custom</span>}
                  {linked.map((c) => (
                    <span key={c.slug} className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{c.label}</span>
                  ))}
                  {linked.length === 0 && <span className="text-slate-400">Not linked to a category</span>}
                </div>
                <div className="mt-auto flex items-center gap-2 pt-1">
                  <a href={`/sites/preview/${t.id}`} target="_blank" rel="noreferrer" className={btn.small}>Preview ↗</a>
                  {t.custom && (
                    <form action={deleteTemplateAction}>
                      <input type="hidden" name="id" value={t.id} />
                      <ConfirmButton className={btn.small + " !text-red-600"} message={`Delete “${t.name}”? Categories using it return to the base template.`}>Delete</ConfirmButton>
                    </form>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <h2 className="mb-3 text-lg font-semibold text-slate-900">Category → template links</h2>
      <Card className="mb-8 overflow-hidden !p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Category</th><th className="px-3 py-3">Website template</th><th className="px-3 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cats.map((c) => (
                <tr key={c.slug}>
                  <td className="px-4 py-2.5">
                    <span className="font-medium text-slate-800">{c.label}</span>
                    {!c.isBuiltin && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">custom</span>}
                  </td>
                  <td className="px-3 py-2.5">
                    <form action={setCategoryTemplateAction} className="flex items-center gap-2">
                      <input type="hidden" name="slug" value={c.slug} />
                      <select name="templateId" defaultValue={c.templateId} className={`${inputCls} max-w-xs`} aria-label={`Template for ${c.label}`}>
                        {opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                      </select>
                      <button className={btn.small} type="submit">Save</button>
                    </form>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {!c.isBuiltin && (
                      <form action={deleteCategoryAction}>
                        <input type="hidden" name="slug" value={c.slug} />
                        <ConfirmButton className="text-xs font-semibold text-red-600" message={`Delete category “${c.label}”? Its businesses move to General.`}>Delete</ConfirmButton>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <AddVariantForm templates={templates.filter((t) => !t.custom).map((t) => ({ id: t.id, name: t.name }))} />
        <AddCategoryForm templates={opts} />
      </div>
    </>
  );
}
