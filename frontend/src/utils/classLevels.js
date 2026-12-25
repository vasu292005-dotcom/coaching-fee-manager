/**
 * Format class names cleanly without restricting coaching institutes to 11th & 12th.
 */
export function formatClassLabel(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  if (/^\d+(st|nd|rd|th)$/i.test(trimmed)) {
    return `Class ${trimmed}`;
  }
  return trimmed;
}

/**
 * Derive a compact uppercase code token from any typed class label (e.g. "10th" -> "10", "JEE Dropper" -> "JEE").
 */
export function deriveClassCodeToken(value, fallback = 'GEN') {
  const trimmed = String(value || '').trim();
  if (!trimmed) return fallback;
  const digitsMatch = trimmed.match(/\d+/);
  if (digitsMatch) return digitsMatch[0].slice(0, 4);
  const alphaOnly = trimmed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return alphaOnly.slice(0, 4) || fallback;
}

/**
 * Collect unique class levels present across students and batches for dynamic filter controls.
 */
export function buildClassFilterOptions(
  students = [],
  batches = [],
  { includeAll = true, allLabel = 'All Classes' } = {},
) {
  const seen = new Map();
  [...students, ...batches].forEach((item) => {
    const raw = String(item?.classLevel || '').trim();
    if (!raw) return;
    const key = raw.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, raw);
    }
  });

  const sorted = Array.from(seen.values()).sort((a, b) => {
    const numA = parseInt(a, 10);
    const numB = parseInt(b, 10);
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
    if (!Number.isNaN(numA)) return -1;
    if (!Number.isNaN(numB)) return 1;
    return a.localeCompare(b);
  });

  const options = sorted.map((val) => ({
    value: val,
    label: formatClassLabel(val),
  }));

  return includeAll ? [{ value: 'all', label: allLabel }, ...options] : options;
}
