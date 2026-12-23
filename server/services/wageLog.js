// Each month's pay after arrival against the salary signed for in Bangladesh, in the same currency only.
// status: paid | short (less than signed for) | unpaid (nothing) | no_salary (no signed salary in that currency).
// The shortfall is what the papers say is owed; it is not a legal finding.
function wageLog(entries, salaries) {
  const owed = new Map();
  const rows = entries.map(entry => {
    const amount = Number(entry.amount);
    const signed = salaries.find(({ currency }) => currency === entry.currency) ?? null;
    let status = 'no_salary';
    let shortfall = null;
    if (signed) {
      shortfall = Math.max(0, Math.round((signed.amount - amount) * 100) / 100);
      status = amount === 0 ? 'unpaid' : shortfall > 0 ? 'short' : 'paid';
      if (shortfall > 0) owed.set(entry.currency, Math.round(((owed.get(entry.currency) ?? 0) + shortfall) * 100) / 100);
    }
    return {
      month: entry.month, amount, currency: entry.currency, note: entry.note ?? null,
      signed: signed?.amount ?? null, documentId: signed?.documentId ?? null, status, shortfall,
    };
  });
  return { entries: rows, salaries, owed: [...owed].map(([currency, amount]) => ({ currency, amount })) };
}

module.exports = { wageLog };
