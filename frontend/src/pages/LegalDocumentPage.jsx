import { ArrowLeft, Cookie, FileText, ShieldCheck, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppLogo } from '../components/common/AppLogo';
import { Button } from '../components/common/Button';
import { env } from '../config/env';
import {
  COOKIE_POLICY_SECTIONS,
  LEGAL_METADATA,
  PRIVACY_POLICY_SECTIONS,
  TERMS_OF_SERVICE_SECTIONS,
  THIRD_PARTY_SDKS_AUDIT,
  triggerCookiePreferences,
} from '../data/legalPolicies';
import { useAuth } from '../hooks/useAuth';

const PAGE_MAP = {
  privacy: {
    title: 'Privacy Policy & Third-Party SDK Audit',
    subtitle: 'Data minimization, minor-student guardian consent, and subprocessors.',
    icon: ShieldCheck,
    sections: PRIVACY_POLICY_SECTIONS,
  },
  terms: {
    title: 'Terms of Service',
    subtitle: 'Workspace rules, payment reconciliation responsibility, and integrity limits.',
    icon: FileText,
    sections: TERMS_OF_SERVICE_SECTIONS,
  },
  cookies: {
    title: 'Cookie & Browser Storage Policy',
    subtitle: 'Transparent summary of functional session storage and zero-tracking guarantee.',
    icon: Cookie,
    sections: COOKIE_POLICY_SECTIONS,
  },
  deletion: {
    title: 'Data Export & Deletion Rights',
    subtitle: 'Clear steps to remove student records or permanently erase your workspace.',
    icon: Trash2,
    sections: [
      {
        title: '1. Delete an Individual Student Record',
        body: 'Open Students, select any student row to open their details drawer, and choose "Delete Student" to permanently remove that student record when permitted.',
      },
      {
        title: '2. Export or Erase Your Entire Teacher Workspace',
        body: 'Visit Settings → Privacy, Consent & Data Deletion while signed in to download a complete JSON copy of your batches, students, payments, and schedules, or permanently delete all your teacher-owned database records, screenshots, and local browser state.',
      },
    ],
  },
};

export function LegalDocumentPage({ docType = 'privacy' }) {
  const { isAuthenticated } = useAuth();
  const doc = PAGE_MAP[docType] || PAGE_MAP.privacy;
  const Icon = doc.icon;

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#111214] py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-2 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111214]"
              aria-label={env.appName}
            >
              <AppLogo size="sm" />
              <span className="text-xs font-semibold font-display text-[#111214]">
                {env.appName}
              </span>
            </Link>
            <span className="text-stone-300" aria-hidden="true">/</span>
            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 hover:text-[#111214] underline underline-offset-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              {isAuthenticated ? 'Back to Workspace' : 'Back to Sign In'}
            </Link>
          </div>
          <span className="text-xs font-mono text-stone-600">
            Effective {LEGAL_METADATA.effectiveDate}
          </span>
        </div>

        <article className="bg-white rounded-2xl border border-[#e6e5e0] p-6 sm:p-8 shadow-2xs space-y-6">
          <header className="flex items-start gap-3 pb-5 border-b border-[#ecebe6]">
            <div className="w-10 h-10 rounded-xl bg-[#f3f3f0] border border-[#e2e1dc] flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5 text-[#111214]" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold font-display text-[#111214] tracking-[-0.02em]">
                {doc.title}
              </h1>
              <p className="text-sm text-stone-600 mt-1">{doc.subtitle}</p>
            </div>
          </header>

          <div className="space-y-5">
            {doc.sections.map((sec) => (
              <section key={sec.title} className="space-y-1.5">
                <h2 className="text-sm font-semibold font-display text-[#111214]">{sec.title}</h2>
                <p className="text-[13px] text-stone-700 leading-relaxed">{sec.body}</p>
              </section>
            ))}
          </div>

          {docType === 'privacy' && (
            <section className="pt-4 border-t border-[#ecebe6] space-y-3">
              <h2 className="text-sm font-semibold font-display text-[#111214]">
                5. Audited Third-Party SDKs &amp; Subprocessors
              </h2>
              <div className="sm:hidden space-y-2.5">
                {THIRD_PARTY_SDKS_AUDIT.map((sdk) => (
                  <div
                    key={sdk.name}
                    className="p-3 rounded-xl border border-[#e6e5e0] bg-[#fafaf8] space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111214]">{sdk.name}</span>
                      <span className="font-medium text-emerald-800">{sdk.tracking}</span>
                    </div>
                    <p className="text-stone-600">{sdk.scope}</p>
                    <p className="text-stone-700 leading-relaxed">{sdk.purpose}</p>
                  </div>
                ))}
              </div>
              <div className="hidden sm:block rounded-xl border border-[#e6e5e0] overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#fafaf8] border-b border-[#ecebe6] text-stone-700">
                      <th className="py-2.5 px-3 font-semibold">SDK / Service</th>
                      <th className="py-2.5 px-3 font-semibold">Scope</th>
                      <th className="py-2.5 px-3 font-semibold">Purpose</th>
                      <th className="py-2.5 px-3 font-semibold">Ad / Analytics Tracking</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f0ec]">
                    {THIRD_PARTY_SDKS_AUDIT.map((sdk) => (
                      <tr key={sdk.name}>
                        <td className="py-2.5 px-3 font-medium text-[#111214]">{sdk.name}</td>
                        <td className="py-2.5 px-3 text-stone-700">{sdk.scope}</td>
                        <td className="py-2.5 px-3 text-stone-700">{sdk.purpose}</td>
                        <td className="py-2.5 px-3 text-emerald-800 font-medium">{sdk.tracking}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {docType === 'cookies' && (
            <div className="pt-2">
              <Button variant="secondary" size="sm" onClick={triggerCookiePreferences}>
                Open Cookie Preferences
              </Button>
            </div>
          )}

          {docType === 'deletion' && (
            <div className="pt-2 flex flex-wrap gap-2.5">
              <Link
                to={isAuthenticated ? '/settings' : '/login'}
                className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-[13px] font-medium bg-[#111214] text-white hover:bg-[#24262b] transition-colors"
              >
                {isAuthenticated ? 'Go to Settings → Data Deletion' : 'Sign In to Manage Data'}
              </Link>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
