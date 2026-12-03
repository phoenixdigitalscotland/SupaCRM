import { ImageResponse } from "next/og";
import { resolvePublicModel } from "@/modules/demos/content";
import { getDemoBySlug } from "@/modules/demos/service";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const demo = await getDemoBySlug(slug);
  const model = demo ? resolvePublicModel(demo) : undefined;
  const name = model?.business?.name ?? "Demo Site";
  const tagline = model?.hero?.subheadline ?? model?.hero?.headline ?? "";
  const primary = model?.theme?.primary ?? "#4f46e5";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "60px",
          background: primary,
          color: "white",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>{name}</div>
        <div style={{ fontSize: 28, marginTop: 20, opacity: 0.9 }}>{tagline}</div>
      </div>
    ),
    size,
  );
}