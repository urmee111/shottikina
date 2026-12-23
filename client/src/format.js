const bdt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export function formatBdt(value) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  return Number.isFinite(number) ? `${bdt.format(number)} BDT` : '—';
}

export function formatNumber(value, digits = 2) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(digits) : '—';
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-GB', withTime
    ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: 'short', year: 'numeric' });
}

export function titleCase(value) {
  return String(value ?? '').replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

// An amount in its own currency, never converted: "1,500 MYR".
export function formatMoney(value, currency) {
  const number = Number(value);
  return Number.isFinite(number) ? `${bdt.format(number)} ${currency}` : '—';
}

// "2026-10" → "October 2026".
export function formatMonth(value) {
  const date = new Date(`${value}-01T00:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}
