/**
 * Build crisp inline SVG WhatsApp UPI payment screenshot previews
 * so the frontend demo works out-of-the-box without external image dependencies.
 */
function createUpiReceiptSvg({ appName, accentColor, amount, senderName, upiId, utr, dateTime }) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="380" height="540" viewBox="0 0 380 540">
      <rect width="380" height="540" rx="24" fill="#ECE5DD"/>
      <rect x="0" y="0" width="380" height="58" rx="0" fill="#075E54"/>
      <text x="20" y="35" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="700" fill="#FFFFFF">WhatsApp · ${senderName}</text>
      <rect x="24" y="80" width="332" height="428" rx="18" fill="#FFFFFF" stroke="#E2E8F0"/>
      <rect x="24" y="80" width="332" height="68" rx="18" fill="${accentColor}"/>
      <rect x="24" y="130" width="332" height="18" fill="${accentColor}"/>
      <text x="190" y="114" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700" fill="#FFFFFF">${appName} Payment Successful</text>
      <text x="190" y="134" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11" fill="#F8FAFC">${dateTime}</text>
      <circle cx="190" cy="190" r="24" fill="#ECFDF5"/>
      <path d="M180 190 L187 197 L202 182" stroke="#059669" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="190" y="250" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="34" font-weight="700" fill="#0F172A">₹${amount.toLocaleString('en-IN')}</text>
      <text x="190" y="276" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="13" fill="#475569">Paid to Apex Scholars Academy</text>
      <line x1="48" y1="304" x2="332" y2="304" stroke="#E2E8F0"/>
      <text x="48" y="334" font-family="Inter, Arial, sans-serif" font-size="11" fill="#64748B">FROM</text>
      <text x="48" y="354" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="600" fill="#0F172A">${senderName}</text>
      <text x="48" y="372" font-family="Inter, Arial, sans-serif" font-size="12" fill="#475569">${upiId}</text>
      <text x="48" y="406" font-family="Inter, Arial, sans-serif" font-size="11" fill="#64748B">UPI TRANSACTION ID / UTR</text>
      <text x="48" y="426" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="700" fill="#0F172A">${utr}</text>
      <rect x="48" y="452" width="284" height="34" rx="8" fill="#F8FAFC" stroke="#E2E8F0"/>
      <text x="190" y="473" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11" fill="#475569">Verified by NPCI UPI Network</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const MOCK_SCREENSHOTS = [
  {
    id: 'scr-1',
    fileName: 'whatsapp_kabir_dec_upi.png',
    uploadedAt: '2026-12-12T08:42:00',
    uploadedBy: 'Dr. Meera Iyer',
    senderPhone: '+91 99100 56230',
    status: 'needs_review',
    confidence: 0.96,
    imageUrl: createUpiReceiptSvg({
      appName: 'Google Pay',
      accentColor: '#1A73E8',
      amount: 4500,
      senderName: 'Neha Verma',
      upiId: 'neha.verma@oksbi',
      utr: '634719820411',
      dateTime: '12 Dec 2026, 08:38 AM',
    }),
    extracted: {
      amount: 4500,
      utr: '634719820411',
      paymentDate: '2026-12-12',
      payerName: 'Neha Verma',
      payerUpi: 'neha.verma@oksbi',
      paymentApp: 'Google Pay',
      matchedStudentId: 'stu-103',
      targetMonthKey: '2026-12',
    },
    notes: 'Guardian sent for Dec/Nov pending fee — check month allocation.',
  },
  {
    id: 'scr-2',
    fileName: 'phonepe_sanya_dec2026.jpg',
    uploadedAt: '2026-12-11T19:15:00',
    uploadedBy: 'Rajesh Sharma',
    senderPhone: '+91 98107 51889',
    status: 'needs_review',
    confidence: 0.93,
    imageUrl: createUpiReceiptSvg({
      appName: 'PhonePe',
      accentColor: '#5F259F',
      amount: 5000,
      senderName: 'Rajiv Bhatia',
      upiId: 'rajiv.bhatia@ybl',
      utr: '634688102934',
      dateTime: '11 Dec 2026, 07:10 PM',
    }),
    extracted: {
      amount: 5000,
      utr: '634688102934',
      paymentDate: '2026-12-11',
      payerName: 'Rajiv Bhatia',
      payerUpi: 'rajiv.bhatia@ybl',
      paymentApp: 'PhonePe',
      matchedStudentId: 'stu-204',
      targetMonthKey: '2026-12',
    },
    notes: 'Auto-matched via guardian name Rajiv Bhatia.',
  },
  {
    id: 'scr-3',
    fileName: 'paytm_rohan_dec_partial.png',
    uploadedAt: '2026-12-11T14:20:00',
    uploadedBy: 'Ananya Deshmukh',
    senderPhone: '+91 97178 90210',
    status: 'needs_review',
    confidence: 0.81,
    imageUrl: createUpiReceiptSvg({
      appName: 'Paytm',
      accentColor: '#002970',
      amount: 4500,
      senderName: 'Devendra Chauhan',
      upiId: 'dchauhan97@paytm',
      utr: '634590112478',
      dateTime: '11 Dec 2026, 02:14 PM',
    }),
    extracted: {
      amount: 4500,
      utr: '634590112478',
      paymentDate: '2026-12-11',
      payerName: 'Devendra Chauhan',
      payerUpi: 'dchauhan97@paytm',
      paymentApp: 'Paytm',
      matchedStudentId: 'stu-105',
      targetMonthKey: '2026-12',
    },
    notes: 'Low image contrast on timestamp; please double-check UTR.',
  },
  {
    id: 'scr-4',
    fileName: 'gpay_aarav_dec2026.png',
    uploadedAt: '2026-12-08T10:05:00',
    uploadedBy: 'Rajesh Sharma',
    senderPhone: '+91 98114 23090',
    status: 'verified',
    confidence: 0.98,
    imageUrl: createUpiReceiptSvg({
      appName: 'Google Pay',
      accentColor: '#1A73E8',
      amount: 4500,
      senderName: 'Sanjay Malhotra',
      upiId: 'sanjay.m@okaxis',
      utr: '634211904812',
      dateTime: '08 Dec 2026, 09:58 AM',
    }),
    extracted: {
      amount: 4500,
      utr: '634211904812',
      paymentDate: '2026-12-08',
      payerName: 'Sanjay Malhotra',
      payerUpi: 'sanjay.m@okaxis',
      paymentApp: 'Google Pay',
      matchedStudentId: 'stu-101',
      targetMonthKey: '2026-12',
    },
    notes: 'Approved and posted to December 2026 ledger.',
  },
];

export const SAMPLE_UPLOAD_PRESETS = [
  {
    label: 'Arjun Deswal (₹5,000 · PhonePe)',
    fileName: 'whatsapp_arjun_deswal_upi.png',
    senderPhone: '+91 98119 66400',
    imageUrl: createUpiReceiptSvg({
      appName: 'PhonePe',
      accentColor: '#5F259F',
      amount: 5000,
      senderName: 'Harish Deswal',
      upiId: 'harish.deswal@ybl',
      utr: '634799231045',
      dateTime: '12 Dec 2026, 09:15 AM',
    }),
    simulatedExtraction: {
      amount: 5000,
      utr: '634799231045',
      paymentDate: '2026-12-12',
      payerName: 'Harish Deswal',
      payerUpi: 'harish.deswal@ybl',
      paymentApp: 'PhonePe',
      matchedStudentId: 'stu-203',
      targetMonthKey: '2026-11',
      confidence: 0.95,
    },
  },
  {
    label: 'Devansh Mittal (₹3,500 · Google Pay)',
    fileName: 'whatsapp_devansh_mittal_gpay.png',
    senderPhone: '+91 99108 11220',
    imageUrl: createUpiReceiptSvg({
      appName: 'Google Pay',
      accentColor: '#1A73E8',
      amount: 3500,
      senderName: 'Pankaj Mittal',
      upiId: 'pankaj.mittal@okhdfcbank',
      utr: '634788109211',
      dateTime: '12 Dec 2026, 09:30 AM',
    }),
    simulatedExtraction: {
      amount: 3500,
      utr: '634788109211',
      paymentDate: '2026-12-12',
      payerName: 'Pankaj Mittal',
      payerUpi: 'pankaj.mittal@okhdfcbank',
      paymentApp: 'Google Pay',
      matchedStudentId: 'stu-207',
      targetMonthKey: '2026-11',
      confidence: 0.94,
    },
  },
];

function createWhatsAppConversationSvg({
  senderName,
  chatText1,
  chatText2,
  appName,
  accentColor,
  amount,
  utr,
  dateTime,
}) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600">
      <rect width="400" height="600" rx="24" fill="#ECE5DD"/>
      <rect x="0" y="0" width="400" height="56" fill="#075E54"/>
      <text x="20" y="34" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700" fill="#FFFFFF">WhatsApp · ${senderName}</text>
      <rect x="20" y="72" width="320" height="66" rx="12" fill="#FFFFFF" stroke="#E2E8F0"/>
      <text x="32" y="95" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="600" fill="#0F172A">${chatText1}</text>
      <text x="32" y="116" font-family="Inter, Arial, sans-serif" font-size="11" fill="#475569">${chatText2}</text>
      <rect x="20" y="152" width="360" height="420" rx="16" fill="#FFFFFF" stroke="#CBD5E1"/>
      <rect x="20" y="152" width="360" height="62" rx="16" fill="${accentColor}"/>
      <rect x="20" y="198" width="360" height="16" fill="${accentColor}"/>
      <text x="200" y="182" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">${appName} Receipt</text>
      <text x="200" y="201" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11" fill="#F8FAFC">${dateTime}</text>
      <text x="200" y="268" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="32" font-weight="700" fill="#0F172A">₹${amount.toLocaleString('en-IN')}</text>
      <text x="200" y="294" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" fill="#475569">To: Apex Scholars Academy</text>
      <line x1="44" y1="320" x2="356" y2="320" stroke="#E2E8F0"/>
      <text x="44" y="352" font-family="Inter, Arial, sans-serif" font-size="11" fill="#64748B">SENDER NAME</text>
      <text x="44" y="372" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="600" fill="#0F172A">${senderName}</text>
      <text x="44" y="408" font-family="Inter, Arial, sans-serif" font-size="11" fill="#64748B">UPI TRANSACTION ID</text>
      <text x="44" y="428" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="700" fill="#0F172A">${utr || 'NOT VISIBLE / BLURRED'}</text>
      <rect x="44" y="464" width="312" height="36" rx="8" fill="#F8FAFC" stroke="#E2E8F0"/>
      <text x="200" y="486" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11" fill="#475569">WhatsApp Fee Receipt Attachment</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const ADD_PAYMENT_SAMPLE_PRESETS = [
  {
    id: 'preset-single',
    label: 'Sample 1: Kabir Verma (Single Match)',
    fileName: 'whatsapp_kabir_verma_11a.png',
    imageUrl: createWhatsAppConversationSvg({
      senderName: 'Neha Verma',
      chatText1: 'Kabir Verma · Class 11th · Batch 11A',
      chatText2: 'Class Days: Monday, Wednesday, Friday (Nov fee)',
      appName: 'Google Pay',
      accentColor: '#1A73E8',
      amount: 4500,
      utr: '634912340987',
      dateTime: '16 Dec 2026, 09:10 AM',
    }),
    mockExtraction: {
      studentName: 'Kabir Verma',
      classLevel: '11th',
      batchName: 'Batch 11A',
      classDays: 'Monday, Wednesday, Friday',
      amount: 4500,
      transactionId: '634912340987',
      transactionDate: '2026-12-16',
      senderName: 'Neha Verma',
      paymentMethod: 'UPI',
      confidence: 0.96,
    },
  },
  {
    id: 'preset-multi',
    label: 'Sample 2: Ambiguous Match & Missing UTR',
    fileName: 'whatsapp_batch12b_partial.jpg',
    imageUrl: createWhatsAppConversationSvg({
      senderName: 'Parent Account',
      chatText1: 'Paid fee for Class 12th · Batch 12B',
      chatText2: 'Tue, Thu, Sat batch (UTR cropped in image)',
      appName: 'PhonePe',
      accentColor: '#5F259F',
      amount: 5000,
      utr: '',
      dateTime: '16 Dec 2026, 08:45 AM',
    }),
    mockExtraction: {
      studentName: '',
      classLevel: '12th',
      batchName: 'Batch 12B',
      classDays: 'Tuesday, Thursday, Saturday',
      amount: 5000,
      transactionId: '',
      transactionDate: '2026-12-16',
      senderName: 'Parent Account',
      paymentMethod: 'UPI',
      confidence: 0.72,
    },
  },
  {
    id: 'preset-duplicate',
    label: 'Sample 3: Duplicate Transaction ID',
    fileName: 'whatsapp_arjun_duplicate_utr.jpeg',
    imageUrl: createWhatsAppConversationSvg({
      senderName: 'Harish Deswal',
      chatText1: 'Arjun Deswal · Class 12th · Batch 12A',
      chatText2: 'Monday, Wednesday, Friday · Re-sent screenshot',
      appName: 'Paytm',
      accentColor: '#002970',
      amount: 5000,
      utr: '634719820411',
      dateTime: '15 Dec 2026, 06:20 PM',
    }),
    mockExtraction: {
      studentName: 'Arjun Deswal',
      classLevel: '12th',
      batchName: 'Batch 12A',
      classDays: 'Monday, Wednesday, Friday',
      amount: 5000,
      transactionId: '634719820411',
      transactionDate: '2026-12-15',
      senderName: 'Harish Deswal',
      paymentMethod: 'UPI',
      confidence: 0.94,
    },
  },
  {
    id: 'preset-multimonth',
    label: 'Sample 4: Multi-Month ₹9,000 (Kabir Verma)',
    fileName: 'whatsapp_kabir_2months_9000.webp',
    imageUrl: createWhatsAppConversationSvg({
      senderName: 'Neha Verma',
      chatText1: 'Kabir Verma · Class 11th · Batch 11A',
      chatText2: 'Paying Nov + Dec 2026 fees together (₹9,000)',
      appName: 'Google Pay',
      accentColor: '#1A73E8',
      amount: 9000,
      utr: '634955443322',
      dateTime: '16 Dec 2026, 10:15 AM',
    }),
    mockExtraction: {
      studentName: 'Kabir Verma',
      classLevel: '11th',
      batchName: 'Batch 11A',
      classDays: 'Monday, Wednesday, Friday',
      amount: 9000,
      transactionId: '634955443322',
      transactionDate: '2026-12-16',
      senderName: 'Neha Verma',
      paymentMethod: 'UPI',
      confidence: 0.95,
      warnings: ['Combined two-month payment detected — allocate across Nov and Dec 2026.'],
    },
  },
];
