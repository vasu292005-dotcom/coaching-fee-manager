/**
 * Primary SaaS sidebar navigation items for Coaching Fee Manager.
 * Permission keys map to hooks/usePermissions.js.
 */
export const SIDEBAR_NAV_ITEMS = [
  {
    path: '/dashboard',
    label: 'Dashboard',
    icon: 'LayoutDashboard',
    description: 'Daily overview of collections, dues, and batch activity.',
    permission: null,
  },
  {
    path: '/students',
    label: 'Students',
    icon: 'GraduationCap',
    description: 'Class 11th & 12th student directory, guardians, and batch assignments.',
    permission: 'canViewStudents',
  },
  {
    path: '/batches',
    label: 'Batches',
    icon: 'Layers',
    description: 'Class 11th & 12th batches, subjects, schedules, and monthly fee plans.',
    permission: 'canViewBatches',
  },
  {
    path: '/payments',
    label: 'Payments',
    icon: 'CreditCard',
    description: 'Verified fee payment ledger, UPI UTR records, and WhatsApp receipts.',
    permission: 'canViewPayments',
  },
  {
    path: '/add-payment',
    label: 'Add Payment',
    icon: 'PlusCircle',
    description: 'Upload a WhatsApp screenshot for AI extraction and payment confirmation.',
    permission: 'canUploadScreenshots',
  },
  {
    path: '/pending-fees',
    label: 'Pending Fees',
    icon: 'AlertCircle',
    description: 'Track overdue and upcoming monthly fees with WhatsApp reminders.',
    permission: 'canViewPayments',
  },
  {
    path: '/reports',
    label: 'Reports',
    icon: 'BarChart3',
    description: 'Monthly revenue trends, collection efficiency, and batch financial statements.',
    permission: 'canViewReports',
  },
  {
    path: '/settings',
    label: 'Settings',
    icon: 'Settings',
    description: 'Invite teachers, manage teacher permissions, and configure centre settings.',
    permission: 'canManageSettings',
  },
];

export const MOBILE_QUICK_PATHS = ['/dashboard', '/students', '/add-payment', '/payments'];
