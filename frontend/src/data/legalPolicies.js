export const COOKIE_CONSENT_KEY = 'cfm_cookie_consent_v1';
export const OPEN_COOKIE_PREFS_EVENT = 'cfm:open-cookie-preferences';

export function triggerCookiePreferences() {
  window.dispatchEvent(new CustomEvent(OPEN_COOKIE_PREFS_EVENT));
}

export const LEGAL_METADATA = {
  appName: 'Coaching Fee Manager',
  effectiveDate: 'December 25, 2026',
  minorAgeThreshold: 18,
};

/**
 * Verified audit of every third-party SDK / external dependency in frontend & backend.
 * Zero advertising trackers, analytics pixels, or session-replay SDKs are included.
 */
export const THIRD_PARTY_SDKS_AUDIT = [
  {
    name: '@supabase/supabase-js & supabase (Python)',
    scope: 'Frontend & Backend',
    purpose: 'Passwordless email OTP authentication, row-level database isolation, and private Storage signed URLs.',
    dataProcessed: 'Teacher email/name, student/batch/fee records, private payment screenshot paths.',
    tracking: 'None (strictly functional)',
  },
  {
    name: 'google-genai (Google Gemini API)',
    scope: 'Backend server-side only',
    purpose: 'Extracts student name, UPI amount, transaction ID, and date from teacher-uploaded payment screenshots.',
    dataProcessed: 'Uploaded receipt image bytes only when you click Analyse Screenshot (never logged or shared with ads).',
    tracking: 'None (API key kept private on backend)',
  },
  {
    name: 'Google Fonts CSS CDN (Inter, Plus Jakarta Sans, JetBrains Mono)',
    scope: 'Frontend stylesheet',
    purpose: 'Typography rendering in the browser.',
    dataProcessed: 'Standard HTTP font request headers (IP / User-Agent) handled by Google Fonts CDN.',
    tracking: 'None configured',
  },
  {
    name: 'React, Vite, Tailwind CSS, Lucide React, Recharts, FastAPI',
    scope: 'Application runtime & UI libraries',
    purpose: 'Local UI rendering, SVG charts, routing, and API validation.',
    dataProcessed: 'No external third-party transmission.',
    tracking: 'None',
  },
];

export const PRIVACY_POLICY_SECTIONS = [
  {
    title: '1. Data Minimization (Only Needed Data)',
    body: 'We collect only the information strictly necessary to operate a Class 11th & 12th coaching fee ledger: a teacher email address and optional display name for OTP login, batch schedules, student academic identifier/name/class, parent/guardian name and phone number for fee reminders, and fee payment records.',
  },
  {
    title: '2. Children & Minor Student Safeguards (Ages Under 18)',
    body: 'Because Class 11th & 12th students are typically minors (under 18), enrollment forms require teachers to confirm verifiable parent or legal guardian consent before saving minor student details. Student personal mobile numbers, home addresses, and government ID numbers are intentionally not collected.',
  },
  {
    title: '3. Private Screenshot Handling & AI Extraction',
    body: 'Uploaded WhatsApp UPI screenshots are stored in a private Supabase Storage bucket scoped strictly to the owning teacher account via Row Level Security and short-lived signed URLs. AI extraction runs server-side only upon explicit teacher action and never auto-confirms payments.',
  },
  {
    title: '4. Your Rights & Data Deletion',
    body: 'Teachers and guardians can export workspace records as JSON/CSV at any time, delete individual student records, or permanently erase all teacher workspace data from Settings or the Data Deletion page.',
  },
];

export const TERMS_OF_SERVICE_SECTIONS = [
  {
    title: '1. Workspace Responsibility',
    body: 'Each verified teacher email receives an isolated workspace. You are responsible for obtaining parent/guardian authorization before entering student details and ensuring accurate fee entries.',
  },
  {
    title: '2. Payment Verification Notice',
    body: 'WhatsApp screenshots and AI-extracted transaction IDs are supporting intake records only. Coaching Fee Manager does not execute bank transfers or prove bank settlement; teachers must verify bank credit before marking payments as Reconciled.',
  },
  {
    title: '3. Acceptable Use & Accounting Integrity',
    body: 'Duplicate non-reversed transaction IDs and over-allocations are blocked to protect fee accuracy. Unauthorized scraping, probing other workspaces, or uploading unrelated sensitive files is prohibited.',
  },
];

export const COOKIE_POLICY_SECTIONS = [
  {
    title: '1. Strictly Necessary Storage & Session Tokens',
    body: 'Used exclusively to keep your verified teacher OTP session signed in, protect cross-site requests, and store your cookie consent choice in browser storage. Cannot be disabled while using authenticated features.',
  },
  {
    title: '2. Optional Functional Preferences',
    body: 'Remembers workspace display preferences (such as locally cached workspace settings when offline/mock mode is used). We do not use advertising, marketing, behavioral profiling, or cross-site tracking cookies.',
  },
];
