import { NextResponse } from "next/server";
// Dynamic import to avoid Turbopack route-handler restriction on react-dom/server.
const renderToStaticMarkup = async (el: any) => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  return renderToStaticMarkup(el);
};
import JSZip from "jszip";
import { getDemoBySlug } from "@/modules/demos/service";
import { applyPatch } from "@/modules/demos/content";
import Site from "@/site-renderer/Site";

export const dynamic = "force-dynamic";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) {
    return NextResponse.json({ ok: false, message: "Invalid slug" }, { status: 400 });
  }

  const url = new URL(req.url);
  const bundleImages = url.searchParams.get("bundleImages") === "1";

  const demo = await getDemoBySlug(slug);
  if (!demo) {
    return NextResponse.json({ ok: false, message: "Demo not found" }, { status: 404 });
  }

  const baseModel = demo.status === "live" && demo.liveModel ? demo.liveModel : demo.model;
  const model = applyPatch(baseModel, demo.contentPatch);

  const siteUrl = (process.env.PUBLIC_BASE_URL?.replace(/\/+$/, "") || "http://localhost:3000") + `/sites/${slug}`;
  // For export, use a clean base URL provided by query or env.
  const publicBase = url.searchParams.get("baseUrl")?.replace(/\/+$/, "") || process.env.PUBLIC_BASE_URL?.replace(/\/+$/, "") || "https://example.com";
  const canonicalUrl = `${publicBase}/`;

  // Render HTML in export mode so images use original URLs.
  process.env.EXPORT_MODE = "1";
  const html = await renderToStaticMarkup(
    <Site model={model} status="published" url={canonicalUrl} agency={{ name: "Your Agency", email: "" }} />,
  );
  delete process.env.EXPORT_MODE;

  // Read site.css
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  let css = "";
  try {
    css = await readFile(join(process.cwd(), "src", "site-renderer", "site.css"), "utf8");
  } catch {
    css = "";
  }

  const zip = new JSZip();
  const assets = zip.folder("assets")!;

  // Collect image URLs
  const imgUrls = new Set<string>();
  const imgRegex = /<img[^>]+src="(https?:\/\/[^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = imgRegex.exec(html)) !== null) {
    imgUrls.add(m[1]);
  }

  // Bundle images if requested
  let finalHtml = html;
  if (bundleImages && imgUrls.size) {
    const urlMap = new Map<string, string>();
    let i = 0;
    for (const imgUrl of imgUrls) {
      try {
        const res = await fetch(imgUrl);
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        const ct = res.headers.get("content-type") || "image/jpeg";
        const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : ct.includes("svg") ? "svg" : "jpg";
        const filename = `assets/images/img-${i}.${ext}`;
        zip.file(filename, buf);
        urlMap.set(imgUrl, filename);
        i++;
      } catch {
        // skip
      }
    }
    // Rewrite src attributes
    for (const [orig, local] of urlMap.entries()) {
      finalHtml = finalHtml.split(orig).join(local);
    }
  }

  assets.file("site.css", css);

  // contact.php
  const contactPhp = `<?php
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit; }
function clean($v){ return trim(strip_tags((string)$v)); }
$name = clean($_POST['name'] ?? '');
$email = filter_var(trim($_POST['email'] ?? ''), FILTER_VALIDATE_EMAIL);
$message = clean($_POST['message'] ?? '');
$hp = trim($_POST['website_hp'] ?? '');
if ($hp !== '') { header('Location: /#contact'); exit; }
if (!$name || !$email || !$message) { header('Location: /#contact?error=1'); exit; }
$to = '${esc(model.business.email || "you@example.com")}';
$subject = 'New contact from website';
$body = "Name: $name\\nEmail: $email\\nMessage:\\n$message";
$headers = "From: noreply@" . ($_SERVER['HTTP_HOST'] ?? 'localhost') . "\\r\\nReply-To: $email";
if (mail($to, $subject, $body, $headers)) {
  header('Location: /#contact?sent=1');
} else {
  header('Location: /#contact?error=1');
}
exit;
?>`;
  zip.file("contact.php", contactPhp);

  // views.php
  const viewsPhp = `<?php
header('Content-Type: application/json');
$file = __DIR__ . '/data/views.txt';
if (!is_dir(__DIR__.'/data')) mkdir(__DIR__.'/data', 0755, true);
if (!file_exists($file)) file_put_contents($file, "0");
$fp = fopen($file, 'c+');
if ($fp && flock($fp, LOCK_EX)) {
  $count = (int)stream_get_contents($fp);
  rewind($fp);
  ftruncate($fp, 0);
  fwrite($fp, (string)($count + 1));
  fflush($fp);
  flock($fp, LOCK_UN);
  fclose($fp);
  echo json_encode(['views' => $count + 1]);
} else {
  echo json_encode(['views' => 0]);
}
?>`;
  zip.file("views.php", viewsPhp);

  // robots.txt
  zip.file("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${publicBase}/sitemap.xml\n`);

  // sitemap.xml
  zip.file("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${publicBase}/</loc></url>\n</urlset>\n`);

  // .htaccess
  zip.file(".htaccess", "DirectoryIndex index.php\n");

  // README
  zip.file("README.txt", `Upload the contents of this ZIP to your web root.\nEnsure PHP mail() is configured or update contact.php.\n`);

  const viewsBeacon = `<script>fetch('views.php').catch(()=>{});</script>`;
  const indexPhp = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(model.seo.title)}</title>
<meta name="description" content="${esc(model.seo.description)}">
<meta name="keywords" content="${esc(model.seo.keywords.join(", "))}">
<link rel="canonical" href="${canonicalUrl}">
<meta property="og:title" content="${esc(model.seo.title)}">
<meta property="og:description" content="${esc(model.seo.description)}">
<meta property="og:url" content="${canonicalUrl}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(model.seo.title)}">
<meta name="twitter:description" content="${esc(model.seo.description)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="assets/site.css">
</head>
<body>
${finalHtml}
${viewsBeacon}
</body>
</html>`;
  zip.file("index.php", indexPhp);

  const content = await zip.generateAsync({ type: "nodebuffer" });
  return new NextResponse(new Uint8Array(content), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}-site.zip"`,
    },
  });
}