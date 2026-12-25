import { Link } from 'react-router-dom';
import { triggerCookiePreferences } from '../../data/legalPolicies';

export function LegalFooter({ className = '' }) {
  return (
    <footer
      aria-label="Legal and privacy navigation"
      className={`border-t border-[#e6e5e0] bg-[#f7f7f5] px-4 sm:px-6 lg:px-8 py-4 text-xs text-stone-600 ${className}`}
    >
      <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
        <p className="text-stone-600">
          Coaching Fee Manager · Zero ad trackers · Minor-safe guardian consent
        </p>

        <nav aria-label="Legal links" className="flex flex-wrap items-center justify-center gap-4">
          <Link to="/privacy-policy" className="hover:text-[#111214] underline underline-offset-2">
            Privacy Policy
          </Link>
          <Link to="/terms-of-service" className="hover:text-[#111214] underline underline-offset-2">
            Terms of Service
          </Link>
          <Link to="/cookie-policy" className="hover:text-[#111214] underline underline-offset-2">
            Cookie Policy
          </Link>
          <Link to="/data-deletion" className="hover:text-[#111214] underline underline-offset-2">
            Data Deletion
          </Link>
          <button
            type="button"
            onClick={triggerCookiePreferences}
            className="hover:text-[#111214] underline underline-offset-2 cursor-pointer"
          >
            Cookie Preferences
          </button>
        </nav>
      </div>
    </footer>
  );
}
