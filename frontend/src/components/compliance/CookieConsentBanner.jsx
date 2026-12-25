import { Cookie, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { COOKIE_CONSENT_KEY, OPEN_COOKIE_PREFS_EVENT } from '../../data/legalPolicies';
import { Button } from '../common/Button';

function readStoredConsent() {
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.essential === 'boolean') return parsed;
  } catch {
    // Ignore storage read errors
  }
  return null;
}

/**
 * Transparent cookie & local-storage consent banner with equal-weight Accept/Reject
 * controls and zero dark patterns.
 */
export function CookieConsentBanner() {
  const [consent, setConsent] = useState(() => readStoredConsent());
  const [isOpen, setIsOpen] = useState(() => !readStoredConsent());
  const [showCustomize, setShowCustomize] = useState(false);
  const [preferencesAllowed, setPreferencesAllowed] = useState(
    () => readStoredConsent()?.preferences ?? false,
  );

  useEffect(() => {
    const onOpenRequest = () => {
      const current = readStoredConsent();
      setPreferencesAllowed(Boolean(current?.preferences));
      setShowCustomize(true);
      setIsOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_PREFS_EVENT, onOpenRequest);
    return () => window.removeEventListener(OPEN_COOKIE_PREFS_EVENT, onOpenRequest);
  }, []);

  const persistChoice = (allowPreferences) => {
    const next = {
      essential: true,
      preferences: Boolean(allowPreferences),
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
    setConsent(next);
    setPreferencesAllowed(Boolean(allowPreferences));
    setIsOpen(false);
    setShowCustomize(false);
  };

  if (!isOpen) return null;

  return (
    <aside
      aria-label="Cookie and storage consent"
      className="fixed bottom-16 lg:bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-lg z-40 bg-white rounded-2xl border border-[#dcdbd4] shadow-[0_18px_48px_-12px_rgba(17,18,20,0.22)] p-4.5 sm:p-5 animate-modal-in"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#f3f3f0] border border-[#e2e1dc] text-[#111214] flex items-center justify-center shrink-0">
            <Cookie className="w-4 h-4" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold font-display text-[#111214]">
            Cookie &amp; Privacy Preferences
          </h2>
        </div>

        {consent && (
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close cookie preferences"
            className="p-1.5 rounded-lg text-stone-500 hover:text-[#111214] hover:bg-stone-100 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="mt-2.5 text-xs text-stone-600 leading-relaxed">
        We use strictly necessary session storage for passwordless OTP login and zero advertising or
        analytics trackers. Read our{' '}
        <Link to="/cookie-policy" className="font-medium text-[#111214] underline underline-offset-2">
          Cookie Policy
        </Link>{' '}
        and{' '}
        <Link to="/privacy-policy" className="font-medium text-[#111214] underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>

      {showCustomize && (
        <div className="mt-3 p-3 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-[#111214]">Strictly Necessary Session Storage</p>
              <p className="text-stone-600 text-[11px]">
                Required for OTP sign-in and security state. Always active.
              </p>
            </div>
            <span className="px-2 py-0.5 rounded bg-stone-200 text-[#111214] text-[11px] font-medium">
              Required
            </span>
          </div>

          <label className="flex items-start justify-between gap-3 pt-2 border-t border-[#ecebe6] cursor-pointer">
            <div>
              <span className="font-semibold text-[#111214] block">Functional Preferences</span>
              <span className="text-stone-600 text-[11px]">
                Remembers display and filter convenience settings in your browser.
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferencesAllowed}
              onChange={(e) => setPreferencesAllowed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-stone-400 text-[#111214] focus:ring-2 focus:ring-[#111214]"
            />
          </label>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setShowCustomize((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 hover:text-[#111214] underline underline-offset-2 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          {showCustomize ? 'Hide Options' : 'Customize'}
        </button>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => persistChoice(false)}
          >
            Essential Only
          </Button>
          {showCustomize ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => persistChoice(preferencesAllowed)}
            >
              Save Preferences
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => persistChoice(true)}
            >
              Accept All
            </Button>
          )}
        </div>
      </div>
    </aside>
  );
}
