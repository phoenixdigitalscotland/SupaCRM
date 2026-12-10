import type { Metadata } from "next";
import { getReviewSiteByToken } from "@/modules/reviews/service";
import { getDemoUrl } from "@/modules/demos/service";
import { getSettings } from "@/modules/settings/service";
import Site from "@/site-renderer/Site";
import ModulesEnhancer from "@/site-renderer/ModulesEnhancer";
import ReviewBar from "@/components/ReviewBar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Review your website",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ token: string }> };

function InvalidReview({ agencyName, agencyEmail }: { agencyName: string; agencyEmail: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-amber-100 text-2xl" aria-hidden="true">🔗</div>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">This review link isn&apos;t valid</h1>
        <p className="mt-2 text-sm text-slate-600">
          The link may have expired or been copied incorrectly. Ask {agencyName} to send you a fresh review link.
        </p>
        {agencyEmail && (
          <a href={`mailto:${agencyEmail}`} className="mt-5 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500">
            Email {agencyName}
          </a>
        )}
      </div>
    </main>
  );
}

export default async function ReviewPage({ params }: Props) {
  const { token } = await params;
  const [review, settings] = await Promise.all([getReviewSiteByToken(token), getSettings()]);

  if (!review) {
    return <InvalidReview agencyName={settings.agencyName} agencyEmail={settings.agencyEmail} />;
  }

  const { site, business, model } = review;
  const url = await getDemoUrl(site.slug);
  const reviewedAt = site.reviewedAt
    ? site.reviewedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <div style={{ background: model.theme.bg, paddingBottom: "7.5rem" }}>
      <Site
        model={model}
        status={site.status}
        url={url}
        agency={{ name: settings.agencyName, email: settings.agencyEmail }}
        showDemoBar={false}
      />
      <ReviewBar
        token={token}
        businessName={business.name}
        initialStatus={site.reviewStatus}
        initialName={site.reviewerName}
        initialEmail={site.reviewerEmail}
        initialComment={site.reviewComment}
        reviewedAt={reviewedAt}
      />
    </div>
  );
}
