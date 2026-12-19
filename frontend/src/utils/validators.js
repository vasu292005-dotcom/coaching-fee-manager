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
