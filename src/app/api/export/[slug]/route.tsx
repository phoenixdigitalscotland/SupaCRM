import { NextResponse } from "next/server";
// Dynamic import to avoid Turbopack route-handler restriction on react-dom/server.
const renderToStaticMarkup = async (el: any) => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  return renderToStaticMarkup(el);
};
import JSZip from "jszip";
import { getDemoBySlug } from "@/modules/demos/service";
import { resolvePublicModel } from "@/modules/demos/content";
import Site from "@/site-renderer/Site";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeBaseUrl(raw: string | null, fallback: string): string {
  const candidate = (raw ?? "").trim();
  if (!candidate) return fallback;
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return fallback;
    return u.origin;
  } catch {
    return fallback;
  }
}

function phpString(s: string) {
  return JSON.stringify(s);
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

  const model = resolvePublicModel(demo);

  const envBase = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, "") || "https://example.com";
  const publicBase = safeBaseUrl(url.searchParams.get("baseUrl"), envBase);
  const canonicalUrl = `${publicBase}/`;

  const html = await renderToStaticMarkup(
    <Site model={model} status="published" url={canonicalUrl} agency={{ name: "Your Agency", email: "" }} renderMode="export" />,
  );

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

  // Manifest for the PHP module loader. Only enabled add-ons are listed; core
  // sections are always part of index.php.
  const enabledModules = model.modules.selections.filter((selection) => selection.enabled);
  zip.file(
    "site.json",
    JSON.stringify(
      {
        version: 1,
        modules: enabledModules,
        model,
      },
      null,
      2,
    ),
  );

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

  // config.sample.php (no secrets)
  const configSample = `<?php
declare(strict_types=1);
// Copy to config.php and fill in your MySQL/MariaDB credentials.
return [
  'db_host' => '127.0.0.1',
  'db_port' => 3306,
  'db_name' => 'your_database',
  'db_user' => 'your_user',
  'db_pass' => 'your_password',
  'db_charset' => 'utf8mb4',
  'table_prefix' => 'site_',
  'mail_to' => ${phpString(model.business.email || "you@example.com")},
];
`;
  zip.file("config.sample.php", configSample);

  zip.folder("includes");
  const dbPhp = `<?php
declare(strict_types=1);

function site_config(): array {
  $configPath = __DIR__ . '/../config.php';
  if (!is_file($configPath)) {
    throw new RuntimeException('Missing config.php. Copy config.sample.php to config.php and set DB credentials.');
  }
  $cfg = require $configPath;
  if (!is_array($cfg)) throw new RuntimeException('Invalid config.php');
  return $cfg;
}

function site_pdo(): PDO {
  static $pdo = null;
  if ($pdo instanceof PDO) return $pdo;
  $cfg = site_config();
  $host = (string)($cfg['db_host'] ?? '127.0.0.1');
  $port = (int)($cfg['db_port'] ?? 3306);
  $name = (string)($cfg['db_name'] ?? '');
  $user = (string)($cfg['db_user'] ?? '');
  $pass = (string)($cfg['db_pass'] ?? '');
  $charset = preg_replace('/[^a-zA-Z0-9]/', '', (string)($cfg['db_charset'] ?? 'utf8mb4')) ?: 'utf8mb4';
  $dsn = "mysql:host={$host};port={$port};dbname={$name};charset={$charset}";
  $pdo = new PDO($dsn, $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
  ]);
  site_ensure_tables($pdo, (string)($cfg['table_prefix'] ?? 'site_'));
  return $pdo;
}

function site_table(string $name): string {
  $cfg = site_config();
  $prefix = preg_replace('/[^a-zA-Z0-9_]/', '', (string)($cfg['table_prefix'] ?? 'site_'));
  $name = preg_replace('/[^a-zA-Z0-9_]/', '', $name);
  return $prefix . $name;
}

function site_ensure_tables(PDO $pdo, string $prefix): void {
  $prefix = preg_replace('/[^a-zA-Z0-9_]/', '', $prefix);
  $pdo->exec("CREATE TABLE IF NOT EXISTS {$prefix}contact_submissions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(190) NOT NULL,
    email VARCHAR(190) NOT NULL,
    message TEXT NOT NULL,
    ip_address VARCHAR(64) NOT NULL DEFAULT '',
    user_agent VARCHAR(255) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  $pdo->exec("CREATE TABLE IF NOT EXISTS {$prefix}quote_requests (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(190) NOT NULL,
    email VARCHAR(190) NOT NULL,
    phone VARCHAR(64) NOT NULL DEFAULT '',
    details TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  $pdo->exec("CREATE TABLE IF NOT EXISTS {$prefix}newsletter_subscribers (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}
`;
  zip.file("includes/db.php", dbPhp);

  // contact.php
  const contactPhp = `<?php
declare(strict_types=1);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit; }
require_once __DIR__ . '/includes/db.php';
require_once __DIR__ . '/includes/security.php';

function clean($v): string { return trim(strip_tags((string)$v)); }

site_session_start();
if (!csrf_verify(isset($_POST['_csrf']) ? (string)$_POST['_csrf'] : null)) {
  header('Location: index.php?contact=error#contact');
  exit;
}
$ip = preg_replace('/[^a-zA-Z0-9:._-]/', '', (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
if (!rate_limit('contact_' . $ip, 5, 3600)) {
  header('Location: index.php?contact=ratelimited#contact');
  exit;
}

$name = clean($_POST['name'] ?? '');
$emailRaw = trim((string)($_POST['email'] ?? ''));
$email = filter_var($emailRaw, FILTER_VALIDATE_EMAIL);
$message = clean($_POST['message'] ?? '');
$hp = trim((string)($_POST['website_hp'] ?? ''));
if ($hp !== '') { header('Location: index.php#contact'); exit; }
if ($name === '' || $email === false || $message === '') { header('Location: index.php?contact=error#contact'); exit; }
if (mb_strlen($name) > 190 || mb_strlen($message) > 5000) { header('Location: index.php?contact=error#contact'); exit; }

try {
  $pdo = site_pdo();
  $stmt = $pdo->prepare('INSERT INTO ' . site_table('contact_submissions') . ' (name, email, message, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)');
  $stmt->execute([
    $name,
    (string)$email,
    $message,
    substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 64),
    substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
  ]);
} catch (Throwable $e) {
  header('Location: index.php?contact=dberror#contact');
  exit;
}

$cfg = site_config();
$to = (string)($cfg['mail_to'] ?? ${phpString(model.business.email || "you@example.com")});
$subject = 'New contact from website';
$body = "Name: $name\nEmail: " . $email . "\nMessage:\n$message";
$host = preg_replace('/[^a-zA-Z0-9.-]/', '', (string)($_SERVER['HTTP_HOST'] ?? 'localhost'));
$from = 'noreply@' . ($host ?: 'localhost');
$headers = "From: $from\r\nReply-To: " . $email;
@mail($to, $subject, $body, $headers);

header('Location: index.php?contact=sent#contact');
exit;
`;
  zip.file("contact.php", contactPhp);

  // views.php
  const viewsPhp = `<?php
declare(strict_types=1);
header('Content-Type: application/json');
$file = __DIR__ . '/data/views.txt';
if (!is_dir(__DIR__.'/data')) mkdir(__DIR__.'/data', 0755, true);
if (!file_exists($file)) file_put_contents($file, "0");
$fp = fopen($file, 'c+');
if ($fp && flock($fp, LOCK_EX)) {
  $count = (int)stream_get_contents($fp);
  $count++;
  rewind($fp);
  ftruncate($fp, 0);
  fwrite($fp, (string)$count);
  fflush($fp);
  flock($fp, LOCK_UN);
  fclose($fp);
  echo json_encode(['views' => $count]);
} else {
  echo json_encode(['views' => 0]);
}
`;
  zip.file("views.php", viewsPhp);

  // robots.txt
  zip.file("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${publicBase}/sitemap.xml\n`);

  // sitemap.xml
  zip.file("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${esc(publicBase)}/</loc></url>\n</urlset>\n`);

  // .htaccess
  zip.file(".htaccess", `DirectoryIndex index.php
Options -Indexes

<FilesMatch "^(config\\.php|config\\.sample\\.php|install\\.sql)$">
  <IfModule mod_authz_core.c>
    Require all denied
  </IfModule>
  <IfModule !mod_authz_core.c>
    Deny from all
  </IfModule>
</FilesMatch>

<IfModule mod_rewrite.c>
RewriteEngine On
RewriteRule ^includes/ - [F,L]
RewriteRule ^data/ - [F,L]
</IfModule>
`);

  // install.sql (manual option; auto-create also runs on first request)
  zip.file("install.sql", `-- Optional manual install. The site also auto-creates tables on first DB-connected request.
CREATE TABLE IF NOT EXISTS site_contact_submissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(190) NOT NULL,
  email VARCHAR(190) NOT NULL,
  message TEXT NOT NULL,
  ip_address VARCHAR(64) NOT NULL DEFAULT '',
  user_agent VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS site_quote_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(190) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(64) NOT NULL DEFAULT '',
  details TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS site_newsletter_subscribers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`);

  // README
  zip.file("README.txt", `Upload the contents of this ZIP to your web root.

1. Copy config.sample.php to config.php and set MySQL/MariaDB credentials.
2. Ensure PHP has PDO + pdo_mysql enabled.
3. Tables are auto-created on first DB-connected request. install.sql is included for manual setup.
4. contact.php stores submissions in the database and attempts to send mail().
5. Protect config.php and data/ on your server. .htaccess includes basic protections for Apache.
`);

  zip.file("includes/security.php", `<?php
declare(strict_types=1);

function site_session_start(): void {
  if (session_status() === PHP_SESSION_ACTIVE) return;
  session_set_cookie_params([
    'httponly' => true,
    'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
    'samesite' => 'Lax',
    'path' => '/',
  ]);
  session_start();
}

function csrf_token(): string {
  site_session_start();
  if (empty($_SESSION['_csrf']) || !is_string($_SESSION['_csrf'])) {
    $_SESSION['_csrf'] = bin2hex(random_bytes(32));
  }
  return $_SESSION['_csrf'];
}

function csrf_verify(?string $token): bool {
  site_session_start();
  $expected = $_SESSION['_csrf'] ?? '';
  return is_string($token) && is_string($expected) && $expected !== '' && hash_equals($expected, $token);
}

function rate_limit(string $key, int $max, int $windowSeconds): bool {
  $dir = __DIR__ . '/../data';
  if (!is_dir($dir)) mkdir($dir, 0755, true);
  $file = $dir . '/ratelimit_' . preg_replace('/[^a-zA-Z0-9_-]/', '', $key) . '.json';
  $now = time();
  $state = ['count' => 0, 'start' => $now];
  if (is_file($file)) {
    $decoded = json_decode((string)file_get_contents($file), true);
    if (is_array($decoded) && isset($decoded['count'], $decoded['start'])) {
      $state = ['count' => (int)$decoded['count'], 'start' => (int)$decoded['start']];
    }
  }
  if (($now - $state['start']) > $windowSeconds) {
    $state = ['count' => 0, 'start' => $now];
  }
  $state['count']++;
  file_put_contents($file, json_encode($state), LOCK_EX);
  return $state['count'] <= $max;
}

function e(string $value): string {
  return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
`);

  const viewsBeacon = `<script>fetch('views.php').catch(()=>{});</script>`;
  const indexPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/includes/security.php';
$csrf = csrf_token();
$status = isset($_GET['contact']) ? (string)$_GET['contact'] : '';
$contactStatus = '';
if ($status === 'sent') {
  $contactStatus = '<p class="s-form-status s-form-status-ok" role="status">Thanks — your message has been sent.</p>';
} elseif ($status === 'error') {
  $contactStatus = '<p class="s-form-status s-form-status-err" role="status">Sorry, your message could not be sent. Please try again.</p>';
} elseif ($status === 'ratelimited') {
  $contactStatus = '<p class="s-form-status s-form-status-err" role="status">Too many attempts. Please try again later.</p>';
} elseif ($status === 'dberror') {
  $contactStatus = '<p class="s-form-status s-form-status-err" role="status">Message could not be saved right now. Please try again later.</p>';
}
$html = ${phpString(finalHtml)};
$html = str_replace('__CSRF_TOKEN__', e($csrf), $html);
$html = str_replace('<div data-contact-status="__CONTACT_STATUS__"></div>', $contactStatus, $html);
?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(model.seo.title)}</title>
<meta name="description" content="${esc(model.seo.description)}">
<meta name="keywords" content="${esc(model.seo.keywords.join(", "))}">
<link rel="canonical" href="${esc(canonicalUrl)}">
<meta property="og:title" content="${esc(model.seo.title)}">
<meta property="og:description" content="${esc(model.seo.description)}">
<meta property="og:url" content="${esc(canonicalUrl)}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(model.seo.title)}">
<meta name="twitter:description" content="${esc(model.seo.description)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="assets/site.css">
<style>.s-form-status{padding:.75rem 1rem;border-radius:.5rem;margin:0 0 1rem;font-size:.9rem}.s-form-status-ok{background:#ecfdf5;color:#166534}.s-form-status-err{background:#fef2f2;color:#991b1b}</style>
</head>
<body>
<?php echo $html; ?>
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