const day = (value) => String(value || '').slice(0, 10);
const round = (n) => Math.round(n * 100) / 100;

/**
 * Bank-statement view of a finance account for a period (dates are YYYY-MM-DD, either may be empty).
 * `entries` must be the full account, oldest first, with runningBalance on each row.
 */
export function buildStatement(entries, from = '', to = '') {
  const before = from ? entries.filter((e) => day(e.entryDate) < from) : [];
  const rows = entries.filter(
    (e) => (!from || day(e.entryDate) >= from) && (!to || day(e.entryDate) <= to)
  );
  const sum = (type) =>
    round(rows.filter((e) => e.type === type).reduce((total, e) => total + Number(e.amount), 0));
  const opening = before.length ? before[before.length - 1].runningBalance : 0;
  const totalIn = sum('IN');
  const totalOut = sum('OUT');
  return { rows, opening, totalIn, totalOut, closing: round(opening + totalIn - totalOut) };
}
