import { NextResponse } from "next/server";
// Dynamic import to avoid Turbopack route-handler restriction on react-dom/server.
const renderToStaticMarkup = async (el: any) => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  return renderToStaticMarkup(el);
};
import JSZip from "jszip";
import { getDemoBySlug } from "@/modules/demos/service";
import { resolvePublicModel } from "@/modules/demos/content";
import { getModuleDefinition } from "@/templates/modules";
import { getSettings } from "@/modules/settings/service";
import { adminMisconfiguredResponse, adminUnauthorizedResponse, isAdminAuthorized } from "@/lib/admin-auth";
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

/** Single-quoted PHP string: no interpolation, safe for HTML/JS payloads. */
function phpString(s: string) {
  return `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

function securityPhpSource(): string {
  return `<?php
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

function site_query_string(string $key): string {
  $value = $_GET[$key] ?? '';
  return is_string($value) ? $value : '';
}
`;
}

function dbPhpSource(): string {
  return `<?php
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
    service VARCHAR(190) NOT NULL DEFAULT '',
    quantity VARCHAR(80) NOT NULL DEFAULT '',
    location VARCHAR(120) NOT NULL DEFAULT '',
    amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    currency VARCHAR(8) NOT NULL DEFAULT 'GBP',
    details TEXT NOT NULL,
    ip_address VARCHAR(64) NOT NULL DEFAULT '',
    user_agent VARCHAR(255) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  $pdo->exec("CREATE TABLE IF NOT EXISTS {$prefix}newsletter_subscribers (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    ip_address VARCHAR(64) NOT NULL DEFAULT '',
    user_agent VARCHAR(255) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  $pdo->exec("CREATE TABLE IF NOT EXISTS {$prefix}advanced_form_submissions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(190) NOT NULL,
    email VARCHAR(190) NOT NULL,
    details TEXT NOT NULL,
    form_data TEXT NOT NULL,
    ip_address VARCHAR(64) NOT NULL DEFAULT '',
    user_agent VARCHAR(255) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}
`;
}

function modulesPhpSource(): string {
  return `<?php
declare(strict_types=1);

function site_module_config(): array {
  $path = dirname(__DIR__) . '/site.json';
  if (!is_file($path)) return [];
  $decoded = json_decode((string)file_get_contents($path), true);
  return is_array($decoded) ? $decoded : [];
}

function site_module_options(string $id): array {
  $cfg = site_module_config();
  foreach (($cfg['modules'] ?? []) as $module) {
    if (is_array($module) && ($module['id'] ?? '') === $id) {
      return is_array($module['options'] ?? null) ? $module['options'] : [];
    }
  }
  return [];
}

function site_module_csv($value): array {
  $value = str_replace([chr(13), chr(10)], ',', (string)$value);
  $parts = explode(',', $value);
  return array_values(array_filter(array_map('trim', $parts), static fn(string $v): bool => $v !== ''));
}

function site_module_num($value, float $fallback = 0): float {
  if (is_int($value) || is_float($value)) return (float)$value;
  if (!is_string($value) || trim($value) === '') return $fallback;
  return is_numeric($value) ? (float)$value : $fallback;
}

function site_module_price_map($value): array {
  $out = [];
  foreach (site_module_csv($value) as $entry) {
    $pos = strpos($entry, ':');
    if ($pos === false) continue;
    $key = trim(substr($entry, 0, $pos));
    if ($key === '') continue;
    $out[$key] = site_module_num(trim(substr($entry, $pos + 1)), 0);
  }
  return $out;
}

function site_module_post(string $key): string {
  $value = $_POST[$key] ?? '';
  return is_string($value) ? $value : '';
}

function site_module_clean($value, int $max = 5000): string {
  if (!is_scalar($value)) return '';
  $clean = trim(strip_tags((string)$value));
  return mb_substr($clean, 0, $max);
}

function site_module_client_ip(): string {
  $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
  return preg_replace('/[^a-zA-Z0-9:._-]/', '', $ip) ?: 'unknown';
}

function site_module_mail(string $subject, string $body, string $replyTo = ''): void {
  $cfg = site_config();
  $to = (string)($cfg['mail_to'] ?? '');
  if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) return;
  $host = preg_replace('/[^a-zA-Z0-9.-]/', '', (string)($_SERVER['HTTP_HOST'] ?? 'localhost')) ?: 'localhost';
  $eol = chr(13) . chr(10);
  $subject = str_replace(["\r", "\n"], '', $subject);
  $replyTo = str_replace(["\r", "\n"], '', trim($replyTo));
  $headers = 'From: noreply@' . $host . $eol;
  if ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
    $headers .= 'Reply-To: ' . $replyTo . $eol;
  }
  @mail($to, $subject, $body, $headers);
}

function site_module_redirect(string $module, string $status, ?string $anchor = null): void {
  $safeModule = preg_replace('/[^a-z0-9-]/', '', $module) ?: 'modules';
  $safeStatus = preg_replace('/[^a-z]/', '', $status) ?: 'error';
  $safeAnchor = preg_replace('/[^a-z0-9-]/', '', $anchor ?? $safeModule) ?: 'modules';
  // The quote module's URL key is "quote" but its rendered section is
  // "module-quote-generator", so link to the real anchor.
  if ($safeAnchor === 'quote') $safeAnchor = 'quote-generator';
  header('Location: ../../index.php?' . $safeModule . '=' . $safeStatus . '#module-' . $safeAnchor);
  exit;
}
`;
}

function quoteHandlerPhpSource(): string {
  return `<?php
declare(strict_types=1);
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); exit; }
require_once dirname(__DIR__, 2) . '/includes/db.php';
require_once dirname(__DIR__, 2) . '/includes/security.php';
require_once dirname(__DIR__, 2) . '/includes/modules.php';

site_session_start();
if (!csrf_verify(isset($_POST['_csrf']) ? (string)$_POST['_csrf'] : null)) {
  site_module_redirect('quote', 'error');
}
$ip = site_module_client_ip();
if (!rate_limit('quote_' . $ip, 5, 3600)) {
  site_module_redirect('quote', 'ratelimited');
}
if (trim(site_module_post('website_hp')) !== '') {
  site_module_redirect('quote', 'error');
}

$name = site_module_clean(site_module_post('name'), 190);
$email = filter_var(trim(site_module_post('email')), FILTER_VALIDATE_EMAIL);
$phone = site_module_clean(site_module_post('phone'), 64);
$service = site_module_clean(site_module_post('service'), 190);
$quantity = site_module_clean(site_module_post('quantity'), 80);
$location = site_module_clean(site_module_post('location'), 120);
$details = site_module_clean(site_module_post('details'), 5000);
if ($name === '' || $email === false || $service === '' || $quantity === '' || $location === '') {
  site_module_redirect('quote', 'error');
}

$options = site_module_options('quote-generator');
$services = site_module_csv($options['services'] ?? '');
$quantities = site_module_csv($options['quantities'] ?? '');
$locations = site_module_csv($options['locations'] ?? '');
if (!in_array($service, $services, true) || !in_array($quantity, $quantities, true) || !in_array($location, $locations, true)) {
  site_module_redirect('quote', 'error');
}

$quantityNumber = (float)preg_replace('/[^0-9.]/', '', $quantity);
if ($quantityNumber <= 0) $quantityNumber = 1;
$adjustments = site_module_price_map($options['locationPrices'] ?? '');
$adjustment = $adjustments[$location] ?? 0;
$amount = round(max(0, site_module_num($options['basePrice'] ?? 0) + (site_module_num($options['pricePerUnit'] ?? 0) * $quantityNumber) + $adjustment), 2);
$currency = strtoupper(preg_replace('/[^a-zA-Z]/', '', (string)($options['currency'] ?? 'GBP')) ?: 'GBP');

try {
  $pdo = site_pdo();
  $stmt = $pdo->prepare('INSERT INTO ' . site_table('quote_requests') . ' (name, email, phone, service, quantity, location, amount, currency, details, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  $stmt->execute([
    $name,
    (string)$email,
    $phone,
    $service,
    $quantity,
    $location,
    $amount,
    $currency,
    $details,
    substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 64),
    substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
  ]);
} catch (Throwable $e) {
  site_module_redirect('quote', 'dberror');
}

$body = "Name: {$name}\\nEmail: {$email}\\nPhone: {$phone}\\nService: {$service}\\nQuantity: {$quantity}\\nLocation: {$location}\\nQuote: {$currency} " . number_format($amount, 2) . "\\nDetails:\\n{$details}";
site_module_mail('New quote request from website', $body, (string)$email);
site_module_redirect('quote', 'sent');
`;
}

function bookingHandlerPhpSource(): string {
  return `<?php
declare(strict_types=1);
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); exit; }
require_once dirname(__DIR__, 2) . '/includes/db.php';
require_once dirname(__DIR__, 2) . '/includes/security.php';
require_once dirname(__DIR__, 2) . '/includes/modules.php';

site_session_start();
if (!csrf_verify(isset($_POST['_csrf']) ? (string)$_POST['_csrf'] : null)) {
  site_module_redirect('booking', 'error');
}
$ip = site_module_client_ip();
if (!rate_limit('booking_' . $ip, 8, 3600)) {
  site_module_redirect('booking', 'ratelimited');
}
if (trim(site_module_post('website_hp')) !== '') {
  site_module_redirect('booking', 'error');
}

$name = site_module_clean(site_module_post('name'), 120);
$email = filter_var(trim(site_module_post('email')), FILTER_VALIDATE_EMAIL);
$phone = site_module_clean(site_module_post('phone'), 60);
$notes = site_module_clean(site_module_post('notes'), 1200);
$dateMode = site_module_post('date_mode') === 'range' ? 'range' : 'single';
$dateStart = site_module_clean(site_module_post('date_start'), 20);
$dateEnd = site_module_clean(site_module_post('date_end'), 20);
if ($dateMode === 'single') $dateEnd = '';
if ($dateMode === 'range' && $dateEnd === '') $dateEnd = $dateStart;

$validDate = static function (string $v): bool {
  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) return false;
  $dt = DateTimeImmutable::createFromFormat('Y-m-d', $v);
  return $dt !== false && $dt->format('Y-m-d') === $v;
};
if ($name === '' || $email === false || !$validDate($dateStart) || ($dateEnd !== '' && !$validDate($dateEnd))) {
  site_module_redirect('booking', 'error');
}
if ($dateEnd !== '' && $dateEnd < $dateStart) {
  $tmp = $dateStart; $dateStart = $dateEnd; $dateEnd = $tmp;
}

try {
  $pdo = site_pdo();
  $stmt = $pdo->prepare('INSERT INTO ' . site_table('booking_requests') . ' (name, email, phone, notes, date_mode, date_start, date_end, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  $stmt->execute([
    $name,
    (string)$email,
    $phone,
    $notes,
    $dateMode,
    $dateStart,
    $dateEnd !== '' ? $dateEnd : null,
    substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 64),
    substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
  ]);
} catch (Throwable $e) {
  site_module_redirect('booking', 'dberror');
}

$when = $dateMode === 'range' && $dateEnd !== '' && $dateEnd !== $dateStart ? ($dateStart . ' to ' . $dateEnd) : $dateStart;
$body = "Name: {$name}\\nEmail: {$email}\\nPhone: {$phone}\\nRequested date: {$when}\\nMode: {$dateMode}\\nNotes:\\n{$notes}";
site_module_mail('New booking request from website', $body, (string)$email);
site_module_redirect('booking', 'sent');
`;
}

function newsletterHandlerPhpSource(): string {
  return `<?php
declare(strict_types=1);
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); exit; }
require_once dirname(__DIR__, 2) . '/includes/db.php';
require_once dirname(__DIR__, 2) . '/includes/security.php';
require_once dirname(__DIR__, 2) . '/includes/modules.php';

site_session_start();
if (!csrf_verify(isset($_POST['_csrf']) ? (string)$_POST['_csrf'] : null)) {
  site_module_redirect('newsletter', 'error');
}
$ip = site_module_client_ip();
if (!rate_limit('newsletter_' . $ip, 5, 3600)) {
  site_module_redirect('newsletter', 'ratelimited');
}
if (trim(site_module_post('website_hp')) !== '') {
  site_module_redirect('newsletter', 'error');
}

$email = filter_var(trim(site_module_post('email')), FILTER_VALIDATE_EMAIL);
if ($email === false) {
  site_module_redirect('newsletter', 'error');
}

try {
  $pdo = site_pdo();
  $stmt = $pdo->prepare('INSERT IGNORE INTO ' . site_table('newsletter_subscribers') . ' (email, ip_address, user_agent) VALUES (?, ?, ?)');
  $stmt->execute([
    (string)$email,
    substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 64),
    substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
  ]);
  if ($stmt->rowCount() < 1) {
    site_module_redirect('newsletter', 'exists');
  }
} catch (Throwable $e) {
  site_module_redirect('newsletter', 'dberror');
}

site_module_mail('New newsletter subscriber', "Email: {$email}", (string)$email);
site_module_redirect('newsletter', 'sent');
`;
}

function advancedFormsHandlerPhpSource(): string {
  return `<?php
declare(strict_types=1);
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); exit; }
require_once dirname(__DIR__, 2) . '/includes/db.php';
require_once dirname(__DIR__, 2) . '/includes/security.php';
require_once dirname(__DIR__, 2) . '/includes/modules.php';

site_session_start();
if (!csrf_verify(isset($_POST['_csrf']) ? (string)$_POST['_csrf'] : null)) {
  site_module_redirect('advanced-forms', 'error');
}
$ip = site_module_client_ip();
if (!rate_limit('advanced_forms_' . $ip, 5, 3600)) {
  site_module_redirect('advanced-forms', 'ratelimited');
}
if (trim(site_module_post('website_hp')) !== '') {
  site_module_redirect('advanced-forms', 'error');
}

$name = site_module_clean(site_module_post('name'), 190);
$email = filter_var(trim(site_module_post('email')), FILTER_VALIDATE_EMAIL);
$details = site_module_clean(site_module_post('details'), 5000);
if ($name === '' || $email === false || $details === '') {
  site_module_redirect('advanced-forms', 'error');
}

$form = [];
foreach ($_POST as $key => $value) {
  if (in_array($key, ['_csrf', 'website_hp'], true) || is_array($value)) continue;
  $safeKey = preg_replace('/[^a-zA-Z0-9_\\-]/', '', (string)$key);
  if ($safeKey === '') continue;
  $form[$safeKey] = site_module_clean($value, 2000);
}
$formJson = json_encode($form, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if (!is_string($formJson)) $formJson = '{}';

try {
  $pdo = site_pdo();
  $stmt = $pdo->prepare('INSERT INTO ' . site_table('advanced_form_submissions') . ' (name, email, details, form_data, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?)');
  $stmt->execute([
    $name,
    (string)$email,
    $details,
    $formJson,
    substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 64),
    substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
  ]);
} catch (Throwable $e) {
  site_module_redirect('advanced-forms', 'dberror');
}

$body = "Name: {$name}\\nEmail: {$email}\\nDetails:\\n{$details}\\n\\nFull submission:\\n{$formJson}";
site_module_mail('New advanced form submission', $body, (string)$email);
site_module_redirect('advanced-forms', 'sent');
`;
}

function installSqlSource(): string {
  return `-- Optional manual install. The site also auto-creates tables on first DB-connected request.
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
  service VARCHAR(190) NOT NULL DEFAULT '',
  quantity VARCHAR(80) NOT NULL DEFAULT '',
  location VARCHAR(120) NOT NULL DEFAULT '',
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  currency VARCHAR(8) NOT NULL DEFAULT 'GBP',
  details TEXT NOT NULL,
  ip_address VARCHAR(64) NOT NULL DEFAULT '',
  user_agent VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS site_newsletter_subscribers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  ip_address VARCHAR(64) NOT NULL DEFAULT '',
  user_agent VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS site_advanced_form_submissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(190) NOT NULL,
  email VARCHAR(190) NOT NULL,
  details TEXT NOT NULL,
  form_data TEXT NOT NULL,
  ip_address VARCHAR(64) NOT NULL DEFAULT '',
  user_agent VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS site_booking_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(64) NOT NULL DEFAULT '',
  notes TEXT NOT NULL,
  date_mode VARCHAR(16) NOT NULL DEFAULT 'single',
  date_start DATE NOT NULL,
  date_end DATE NULL,
  ip_address VARCHAR(64) NOT NULL DEFAULT '',
  user_agent VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`;
}

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) {
    return NextResponse.json({ ok: false, message: "Invalid slug" }, { status: 400 });
  }

  if (process.env.NODE_ENV === "production" && !process.env.ADMIN_PASSWORD) {
    return adminMisconfiguredResponse();
  }
  if (!isAdminAuthorized(req.headers.get("authorization"))) {
    return adminUnauthorizedResponse();
  }

  const url = new URL(req.url);
  const bundleImages = url.searchParams.get("bundleImages") === "1";

  const demo = await getDemoBySlug(slug);
  if (!demo) {
    return NextResponse.json({ ok: false, message: "Demo not found" }, { status: 404 });
  }

  const model = resolvePublicModel(demo);
  const settings = await getSettings();
  const zip = new JSZip();

  // Package uploaded custom font as a real asset for export (and avoid huge data URL in HTML).
  let exportedFontPath = "";
  let exportedFontData = model.theme.customFontData || "";
  let exportedFontMime = "";
  if (exportedFontData.startsWith("data:font/")) {
    const m = /^data:(font\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(exportedFontData);
    if (m) {
      exportedFontMime = m[1].toLowerCase();
      const ext = exportedFontMime.includes("woff2") ? "woff2" : exportedFontMime.includes("woff") ? "woff" : exportedFontMime.includes("otf") ? "otf" : "ttf";
      const safeName = (model.theme.customFontName || "custom-font").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "custom-font";
      exportedFontPath = `assets/fonts/${safeName}.${ext}`;
      try {
        zip.file(exportedFontPath, Buffer.from(m[2].replace(/\s+/g, ""), "base64"));
      } catch {
        exportedFontPath = "";
      }
    }
  }

  const envBase = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, "") || "https://example.com";
  const publicBase = safeBaseUrl(url.searchParams.get("baseUrl"), envBase);
  const canonicalUrl = `${publicBase}/`;

  const modelForExport = exportedFontPath
    ? { ...model, theme: { ...model.theme, customFontData: exportedFontPath, customFontName: model.theme.customFontName || "Custom Font" } }
    : model;

  const html = await renderToStaticMarkup(
    <Site model={modelForExport} status="published" url={canonicalUrl} agency={{ name: settings.agencyName || "Your Agency", email: settings.agencyEmail || "", website: settings.agencyWebsite || "" }} renderMode="export" />,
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
  // Contact and add-on form submissions are emailed here. This is generated
  // from the business email in the CRM; change it only if asked to use another inbox.
  'mail_to' => ${phpString(model.business.email || "you@example.com")},
];
`;
  zip.file("config.sample.php", configSample);

  zip.file("includes/db.php", dbPhpSource());
  zip.file("includes/security.php", securityPhpSource());
  zip.file("includes/modules.php", modulesPhpSource());

  // Only selected add-ons are packaged. Functional modules get a PHP handler;
  // static or placeholder modules get a module descriptor/README.
  for (const selection of enabledModules) {
    const def = getModuleDefinition(selection.id);
    zip.file(
      `modules/${selection.id}/module.json`,
      JSON.stringify({ id: selection.id, label: def.label, enabled: true, options: selection.options }, null, 2),
    );
    if (selection.id === "quote-generator") {
      zip.file("modules/quote-generator/handler.php", quoteHandlerPhpSource());
    } else if (selection.id === "newsletter") {
      zip.file("modules/newsletter/handler.php", newsletterHandlerPhpSource());
    } else if (selection.id === "advanced-forms") {
      zip.file("modules/advanced-forms/handler.php", advancedFormsHandlerPhpSource());
    } else if (selection.id === "booking") {
      zip.file("modules/booking/handler.php", bookingHandlerPhpSource());
    } else {
      zip.file(
        `modules/${selection.id}/README.txt`,
        `${def.label}: this add-on is included as a placeholder in this export. Its UI is rendered by the site, but no server-side handler is enabled yet.`,
      );
    }
  }

  // contact.php
  const contactPhp = `<?php
declare(strict_types=1);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit; }
require_once __DIR__ . '/includes/db.php';
require_once __DIR__ . '/includes/security.php';

function clean($v): string { return is_scalar($v) ? trim(strip_tags((string)$v)) : ''; }
function post_string(string $key): string { $v = $_POST[$key] ?? ''; return is_string($v) ? $v : ''; }

site_session_start();
if (!csrf_verify(isset($_POST['_csrf']) && is_string($_POST['_csrf']) ? $_POST['_csrf'] : null)) {
  header('Location: index.php?contact=error#contact');
  exit;
}
$ip = preg_replace('/[^a-zA-Z0-9:._-]/', '', (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
if (!rate_limit('contact_' . $ip, 5, 3600)) {
  header('Location: index.php?contact=ratelimited#contact');
  exit;
}

$name = clean(post_string('name'));
$emailRaw = trim(post_string('email'));
$email = filter_var($emailRaw, FILTER_VALIDATE_EMAIL);
$message = clean(post_string('message'));
$hp = trim(post_string('website_hp'));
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
$to = (string)($cfg['mail_to'] ?? '');
if ($to === '') $to = ${phpString(model.business.email || "you@example.com")};
$subject = str_replace(["
","
"], '', 'New contact from website');
$body = "Name: $name\\nEmail: " . $email . "\\nMessage:\\n$message";
$host = preg_replace('/[^a-zA-Z0-9.-]/', '', (string)($_SERVER['HTTP_HOST'] ?? 'localhost'));
$from = 'noreply@' . ($host ?: 'localhost');
$headers = "From: $from\\r\\nReply-To: " . $email;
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
  zip.file(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${esc(publicBase)}/</loc></url>\n</urlset>\n`,
  );

  // .htaccess
  zip.file(
    ".htaccess",
    `DirectoryIndex index.php
Options -Indexes

<FilesMatch "^(config\\.php|config\\.sample\\.php|install\\.sql|site\\.json)$">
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
`,
  );

  zip.file("install.sql", installSqlSource());

  const moduleList = enabledModules.length
    ? enabledModules.map((selection) => `- ${getModuleDefinition(selection.id).label} (modules/${selection.id}/)`).join("\n")
    : "- No add-on modules selected.";

  // README
  zip.file(
    "README.txt",
    `Upload the contents of this ZIP to your web root.

1. Copy config.sample.php to config.php and set MySQL/MariaDB credentials.
2. Ensure PHP has PDO + pdo_mysql enabled and the site root (especially data/) is writable by the web server.
3. Tables are auto-created on first DB-connected request. install.sql is included for manual setup.
4. contact.php stores submissions in the database and attempts to send mail().
5. Add-on modules in this package:
${moduleList}
6. Quote, newsletter, and advanced-form handlers live in modules/<id>/handler.php and store submissions before emailing.
7. Payments are a UI placeholder only; no payment gateway is connected.
8. Protect config.php, site.json, and data/ on your server. .htaccess includes basic protections for Apache.
`,
  );

  const viewsBeacon = `<script>fetch('views.php').catch(()=>{});</script>`;
  const indexPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/includes/security.php';
$csrf = csrf_token();
$status = site_query_string('contact');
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

function module_status(string $module, string $status): string {
  $messages = [
    'quote' => [
      'sent' => ['ok', 'Thanks — your quote request has been sent.'],
      'error' => ['err', 'Sorry, we could not create that quote. Please check your details and try again.'],
      'ratelimited' => ['err', 'Too many quote requests. Please try again later.'],
      'dberror' => ['err', 'Your quote could not be saved right now. Please try again later.'],
    ],
    'newsletter' => [
      'sent' => ['ok', 'Thanks — you are subscribed.'],
      'exists' => ['ok', 'You are already subscribed.'],
      'error' => ['err', 'Please enter a valid email address.'],
      'ratelimited' => ['err', 'Too many signups. Please try again later.'],
      'dberror' => ['err', 'Signup could not be saved right now. Please try again later.'],
    ],
    'advanced-forms' => [
      'sent' => ['ok', 'Thanks — your request has been sent.'],
      'error' => ['err', 'Please check the required fields and try again.'],
      'ratelimited' => ['err', 'Too many requests. Please try again later.'],
      'dberror' => ['err', 'Your request could not be saved right now. Please try again later.'],
    ],
    'booking' => [
      'sent' => ['ok', 'Thanks — your booking request has been received.'],
      'error' => ['err', 'Please check your details and try again.'],
      'ratelimited' => ['err', 'Too many booking requests. Please try again later.'],
      'dberror' => ['err', 'Your booking request could not be saved right now. Please try again later.'],
    ],
  ];
  $module = preg_replace('/[^a-z-]/', '', $module);
  $status = preg_replace('/[^a-z]/', '', $status);
  if (!isset($messages[$module][$status])) return '';
  $entry = $messages[$module][$status];
  return '<p class="s-form-status s-form-status-' . $entry[0] . '" role="status">' . e($entry[1]) . '</p>';
}

$html = ${phpString(finalHtml)};
$html = str_replace('__CSRF_TOKEN__', e($csrf), $html);
$html = str_replace('<div data-contact-status="__CONTACT_STATUS__"></div>', $contactStatus, $html);
$moduleStatusPlaceholders = [
  '<div data-module-status="__QUOTE_STATUS__"></div>' => module_status('quote', site_query_string('quote')),
  '<div data-module-status="__NEWSLETTER_STATUS__"></div>' => module_status('newsletter', site_query_string('newsletter')),
  '<div data-module-status="__ADVANCED_FORMS_STATUS__"></div>' => module_status('advanced-forms', site_query_string('advanced-forms')),
  '<p class="s-form-status" data-booking-status aria-live="polite"></p>' => str_replace('data-booking-status', 'data-booking-status data-module-status="booking"', module_status('booking', site_query_string('booking'))),
];
foreach ($moduleStatusPlaceholders as $placeholder => $statusHtml) {
  $replacement = $statusHtml === '' ? '' : '<div data-module-status>' . $statusHtml . '</div>';
  $html = str_replace($placeholder, $replacement, $html);
}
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

  // avoid embedding huge data URL twice when a font asset was packaged
  zip.file("site.json", JSON.stringify({ ...modelForExport, exportedAt: new Date().toISOString() }, null, 2));

  const content = await zip.generateAsync({ type: "nodebuffer" });
  return new NextResponse(new Uint8Array(content), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}-site.zip"`,
    },
  });
}
