import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_ORIGIN = 'https://coaching-fee-manager.vercel.app';

const ROUTE_META = {
  '/': {
    title: 'Coaching Fee Manager — Fee & Batch Workspace',
    description:
      'Coaching Fee Manager — manage coaching batches across all classes, student enrollments, monthly and multi-cycle fee ledgers, pending dues, and WhatsApp UPI receipt verification.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/`,
  },
  '/login': {
    title: 'Sign In — Coaching Fee Manager',
    description:
      'Sign in or register as a teacher with passwordless email OTP to manage batches across all classes and fee records.',
    robots: 'noindex, nofollow',
    canonical: `${SITE_ORIGIN}/login`,
  },
  '/dashboard': {
    title: 'Dashboard — Coaching Fee Manager',
    description:
      'Live coaching fee collections, pending monthly dues, batch headcounts, and recent ledger activity.',
    robots: 'noindex, nofollow',
    canonical: null,
  },
  '/students': {
    title: 'Students — Coaching Fee Manager',
    description:
      'Manage student enrollments across all classes, guardian contact details, fee cycles, and payment histories.',
    robots: 'noindex, nofollow',
    canonical: null,
  },
  '/batches': {
    title: 'Batches — Coaching Fee Manager',
    description:
      'Organize coaching batches, weekly class days, timings, classroom capacities, and student assignments.',
    robots: 'noindex, nofollow',
    canonical: null,
  },
  '/add-payment': {
    title: 'Add Payment — Coaching Fee Manager',
    description:
      'Upload WhatsApp UPI payment screenshots, verify extracted receipt details, match students, and allocate dues.',
    robots: 'noindex, nofollow',
    canonical: null,
  },
  '/payments': {
    title: 'Payments Ledger — Coaching Fee Manager',
    description:
      'Inspect all fee transactions, UPI transaction references, attached screenshots, and bank reconciliation status.',
    robots: 'noindex, nofollow',
    canonical: null,
  },
  '/pending-fees': {
    title: 'Pending Fees — Coaching Fee Manager',
    description:
      'Track unpaid and partially paid installments, overdue days, and send pre-filled WhatsApp fee reminders.',
    robots: 'noindex, nofollow',
    canonical: null,
  },
  '/reports': {
    title: 'Financial Reports — Coaching Fee Manager',
    description:
      'Daily, weekly, monthly, batch-wise, class-wise, student-wise, and pending fee analytics with CSV export.',
    robots: 'noindex, nofollow',
    canonical: null,
  },
  '/settings': {
    title: 'Settings & Privacy — Coaching Fee Manager',
    description:
      'Manage your teacher profile, institute billing rules, cookie preferences, and data export or deletion controls.',
    robots: 'noindex, nofollow',
    canonical: null,
  },
  '/privacy-policy': {
    title: 'Privacy Policy — Coaching Fee Manager',
    description:
      'Data minimization practices, minor student guardian consent, private storage security, and audited third-party SDKs.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/privacy-policy`,
  },
  '/terms-of-service': {
    title: 'Terms of Service — Coaching Fee Manager',
    description:
      'Workspace responsibilities, manual fee reconciliation requirements, and acceptable use terms.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/terms-of-service`,
  },
  '/cookie-policy': {
    title: 'Cookie Policy — Coaching Fee Manager',
    description:
      'How strictly necessary browser session tokens and functional preferences are stored without tracking.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/cookie-policy`,
  },
  '/data-deletion': {
    title: 'Data Deletion — Coaching Fee Manager',
    description:
      'Instructions and controls to export records, delete individual student entries, or erase teacher workspace data.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/data-deletion`,
  },
};

const NOT_FOUND_META = {
  title: 'Page Not Found (404) — Coaching Fee Manager',
  description: 'The requested Coaching Fee Manager page could not be found.',
  robots: 'noindex, nofollow',
  canonical: null,
};

function upsertMeta(name, content) {
  let tag = document.querySelector(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('name', name);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function syncCanonical(href) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function useDocumentMeta() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    const cleanPath = pathname.replace(/\/+$/, '') || '/';
    const hasJoinQuery = Boolean(new URLSearchParams(search).get('join'));
    const meta =
      hasJoinQuery || cleanPath.startsWith('/join/')
        ? {
            title: 'Batch Invitation — Join Batch',
            description: 'Student registration form for a coaching batch.',
            robots: 'noindex, nofollow',
            canonical: null,
          }
        : ROUTE_META[cleanPath] || NOT_FOUND_META;
    document.title = meta.title;
    upsertMeta('description', meta.description);
    upsertMeta('robots', meta.robots);
    syncCanonical(meta.canonical);
  }, [pathname, search]);
}
