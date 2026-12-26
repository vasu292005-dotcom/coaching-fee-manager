import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const BASE_HTML_PATH = path.join(DIST_DIR, 'index.html');
const SITE_ORIGIN = 'https://coaching-fee-manager.vercel.app';

if (!fs.existsSync(BASE_HTML_PATH)) {
  console.error('[prerender] dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(BASE_HTML_PATH, 'utf8');

/**
 * Public-only route metadata for build-time static HTML generation.
 * Never add /login or any authenticated route (/dashboard, /students, etc.).
 */
const PUBLIC_ROUTES = [
  {
    route: 'privacy-policy',
    title: 'Privacy Policy — Coaching Fee Manager',
    description:
      'Data minimization practices, minor student guardian consent, private storage security, and audited third-party SDKs.',
    heading: 'Privacy Policy & Third-Party SDK Audit',
    paragraphs: [
      'Coaching Fee Manager collects only the information strictly necessary to operate a coaching fee ledger: teacher email and optional display name for OTP login, batch schedules, student academic identifier/name/class, guardian contact details, and fee payment records.',
      'Because Class 11th & 12th students are typically minors (under 18), enrollment forms require teachers to confirm verifiable parent or legal guardian consent before saving student details. Student personal mobile numbers, home addresses, and government ID numbers are intentionally not collected.',
      'Uploaded WhatsApp UPI screenshots are stored in private storage scoped strictly to the owning teacher account. AI extraction runs server-side only upon explicit teacher action and never auto-confirms payments.',
      'Zero advertising trackers, analytics pixels, or session-replay SDKs are used.',
    ],
  },
  {
    route: 'terms-of-service',
    title: 'Terms of Service — Coaching Fee Manager',
    description:
      'Workspace responsibilities, manual fee reconciliation requirements, and acceptable use terms.',
    heading: 'Terms of Service',
    paragraphs: [
      'Each verified teacher email receives an isolated workspace. Teachers are responsible for obtaining parent or guardian authorization before entering student details and ensuring accurate fee entries.',
      'WhatsApp screenshots and AI-extracted transaction IDs are supporting intake records only. Coaching Fee Manager does not execute bank transfers or prove bank settlement; teachers must verify bank credit before marking payments as Reconciled.',
      'Duplicate non-reversed transaction IDs and over-allocations are blocked to protect fee accuracy.',
    ],
  },
  {
    route: 'cookie-policy',
    title: 'Cookie Policy — Coaching Fee Manager',
    description:
      'How strictly necessary browser session tokens and functional preferences are stored without tracking.',
    heading: 'Cookie & Browser Storage Policy',
    paragraphs: [
      'Strictly necessary browser storage and session tokens are used exclusively to keep your verified teacher OTP session signed in, protect cross-site requests, and store your cookie consent preference.',
      'Coaching Fee Manager does not use advertising, marketing, behavioral profiling, or cross-site tracking cookies.',
    ],
  },
  {
    route: 'data-deletion',
    title: 'Data Deletion — Coaching Fee Manager',
    description:
      'Instructions and controls to export records, delete individual student entries, or erase teacher workspace data.',
    heading: 'Data Export & Deletion Rights',
    paragraphs: [
      'Teachers can remove individual student records directly from the Students details drawer when permitted.',
      'Teachers can export a complete JSON copy of their batches, students, payments, and schedules, or permanently delete all teacher-owned database records, screenshots, and local browser state from Settings.',
    ],
  },
];

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildRouteHtml(entry) {
  const canonicalUrl = `${SITE_ORIGIN}/${entry.route}`;
  const titleEsc = escapeHtml(entry.title);
  const descEsc = escapeHtml(entry.description);

  const noscriptBody = [
    `<noscript>`,
    `  <main style="max-width:720px;margin:0 auto;padding:32px 20px;font-family:system-ui,-apple-system,sans-serif;line-height:1.6;color:#111214;">`,
    `    <h1>${escapeHtml(entry.heading)}</h1>`,
    ...entry.paragraphs.map((p) => `    <p>${escapeHtml(p)}</p>`),
    `    <nav aria-label="Public links">`,
    `      <a href="/">Home</a> &middot; <a href="/login">Teacher Sign In</a> &middot; `,
    `      <a href="/privacy-policy">Privacy Policy</a> &middot; <a href="/terms-of-service">Terms of Service</a> &middot; `,
    `      <a href="/cookie-policy">Cookie Policy</a> &middot; <a href="/data-deletion">Data Deletion</a>`,
    `    </nav>`,
    `  </main>`,
    `</noscript>`,
  ].join('\n    ');

  return baseHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${titleEsc}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      `<meta name="description" content="${descEsc}" />`,
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
      `<link rel="canonical" href="${canonicalUrl}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:title" content="${titleEsc}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${descEsc}" />`,
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:url" content="${canonicalUrl}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:title" content="${titleEsc}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:description" content="${descEsc}" />`,
    )
    .replace(/<noscript>[\s\S]*?<\/noscript>/, noscriptBody);
}

for (const entry of PUBLIC_ROUTES) {
  const outDir = path.join(DIST_DIR, entry.route);
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'index.html');
  fs.writeFileSync(outFile, buildRouteHtml(entry), 'utf8');
  console.log(`[prerender] generated dist/${entry.route}/index.html`);
}
