export const SAMPLE_OWNER_TEACHER_ID = '11111111-1111-4111-8111-111111111111';

export const MOCK_USERS = [
  {
    id: SAMPLE_OWNER_TEACHER_ID,
    name: 'Dr. Meera Iyer',
    email: 'meera.iyer@apexscholars.in',
    phone: '+91 98732 11904',
    role: 'teacher',
    isActive: true,
    status: 'active',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Rajesh Sharma',
    email: 'rajesh.sharma@apexscholars.in',
    phone: '+91 98110 45210',
    role: 'teacher',
    isActive: true,
    status: 'active',
  },
];

export const DEFAULT_CENTRE_SETTINGS = {
  centreName: 'Coaching Fee Manager',
  tagline: 'Class 11th & 12th Board + Competitive Coaching',
  phone: '',
  email: '',
  address: '',
  upiId: '',
  academicSession: '2026-27',
  monthlyDueDay: 10,
  lateFeePerDay: 50,
  whatsappReminderTemplate:
    'Namaste {guardianName}, gentle reminder that monthly coaching fee of {amount} for {studentName} ({batchName}) for {month} is pending. Kindly pay via UPI ({upiId}) and share the screenshot on WhatsApp. - {centreName}',
};
