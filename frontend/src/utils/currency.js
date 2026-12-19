const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/**
 * Format a numeric value into Indian Rupee notation (e.g., ₹12,500).
 */
export function formatINR(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return '₹0';
  return inrFormatter.format(num);
}

/**
 * Format compact INR values for chart axes (e.g., ₹45k, ₹1.2L).
 */
export function formatCompactINR(amount) {
  const num = Number(amount) || 0;
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (num >= 1000) {
    return `₹${(num / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `₹${num}`;
}

/**
 * Calculate percentage safely without dividing by zero.
 */
export function calculateRate(part, total) {
  if (!total || total <= 0) return 0;
  return Math.round((part / total) * 100);
}
