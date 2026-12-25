/**
 * Validate 10-digit Indian mobile numbers (with optional +91 prefix).
 */
export function isValidPhone(phone) {
  if (!phone) return false;
  const cleaned = String(phone).replace(/[\s-]/g, '').replace(/^\+91/, '');
  return /^[6-9]\d{9}$/.test(cleaned);
}

/**
 * Validate positive fee / payment amounts.
 */
export function isValidAmount(amount) {
  const num = Number(amount);
  return Number.isFinite(num) && num > 0;
}

/**
 * Validate UPI UTR / Transaction Reference ID (8-22 alphanumeric characters).
 */
export function isValidUtr(utr) {
  if (!utr) return false;
  return /^[A-Za-z0-9]{8,22}$/.test(String(utr).trim());
}

/**
 * Format phone string into a clickable tel: URI.
 */
export function toTelHref(phone) {
  const cleaned = String(phone || '').replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return `tel:${cleaned}`;
  if (cleaned.length === 10) return `tel:+91${cleaned}`;
  return `tel:${cleaned}`;
}

/**
 * Format email string into a clickable mailto: URI.
 */
export function toMailtoHref(email) {
  const clean = String(email || '').trim();
  return clean ? `mailto:${clean}` : '';
}
