import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ROUTE_META = {
  '/login': {
    title: 'Sign In — Coaching Fee Manager',
    description:
      'Sign in or register as a teacher with passwordless email OTP to manage Class 11th and 12th batches and fee records.',
  },
  '/dashboard': {
    title: 'Dashboard — Coaching Fee Manager',
    description:
      'Live coaching fee collections, pending monthly dues, batch headcounts, and recent ledger activity.',
  },
  '/students': {
    title: 'Students — Coaching Fee Manager',
    description:
      'Manage Class 11th & 12th student enrollments, guardian contact details, fee cycles, and payment histories.',
  },
  '/batches': {
    title: 'Batches — Coaching Fee Manager',
    description:
      'Organize coaching batches, weekly class days, timings, classroom capacities, and student assignments.',
  },
  '/add-payment': {
    title: 'Add Payment — Coaching Fee Manager',
    description:
      'Upload WhatsApp UPI payment screenshots, verify extracted receipt details, match students, and allocate dues.',
  },
  '/payments': {
    title: 'Payments Ledger — Coaching Fee Manager',
    description:
      'Inspect all fee transactions, UPI transaction references, attached screenshots, and bank reconciliation status.',
  },
  '/pending-fees': {
    title: 'Pending Fees — Coaching Fee Manager',
    description:
      'Track unpaid and partially paid installments, overdue days, and send pre-filled WhatsApp fee reminders.',
  },
  '/reports': {
    title: 'Financial Reports — Coaching Fee Manager',
    description:
      'Daily, weekly, monthly, batch-wise, class-wise, student-wise, and pending fee analytics with CSV export.',
  },
  '/settings': {
    title: 'Settings & Privacy — Coaching Fee Manager',
    description:
      'Manage your teacher profile, institute billing rules, cookie preferences, and data export or deletion controls.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy — Coaching Fee Manager',
    description:
      'Data minimization practices, minor student guardian consent, private storage security, and audited third-party SDKs.',
  },
  '/terms-of-service': {
    title: 'Terms of Service — Coaching Fee Manager',
    description:
      'Workspace responsibilities, manual fee reconciliation requirements, and acceptable use terms.',
  },
  '/cookie-policy': {
    title: 'Cookie Policy — Coaching Fee Manager',
    description:
      'How strictly necessary browser session tokens and functional preferences are stored without tracking.',
  },
  '/data-deletion': {
    title: 'Data Deletion — Coaching Fee Manager',
    description:
      'Instructions and controls to export records, delete individual student entries, or erase teacher workspace data.',
  },
};

const NOT_FOUND_META = {
  title: 'Page Not Found (404) — Coaching Fee Manager',
  description: 'The requested Coaching Fee Manager page could not be found.',
};

export function useDocumentMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const cleanPath = pathname.replace(/\/+$/, '') || '/';
    const meta = ROUTE_META[cleanPath] || NOT_FOUND_META;
    document.title = meta.title;

    let descTag = document.querySelector('meta[name="description"]');
    if (!descTag) {
      descTag = document.createElement('meta');
      descTag.setAttribute('name', 'description');
      document.head.appendChild(descTag);
    }
    descTag.setAttribute('content', meta.description);
  }, [pathname]);
}
