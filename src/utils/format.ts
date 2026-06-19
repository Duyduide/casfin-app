export function formatVND(amount: number | string): string {
  const num = Math.round(typeof amount === 'string' ? parseFloat(amount) : amount);
  if (isNaN(num)) return '0 ₫';
  const abs = Math.abs(num);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (num < 0 ? '-' : '') + formatted + ' ₫';
}

export function formatShortVND(amount: number | string): string {
  const num = Math.round(typeof amount === 'string' ? parseFloat(amount) : amount);
  if (isNaN(num)) return '0 ₫';
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}T ₫`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M ₫`;
  return formatVND(num);
}

export function formatDate(isoDate: string): string {
  const d = new Date(isoDate);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export function formatMonthYear(date: Date): string {
  return `Tháng ${date.getMonth() + 1}/${date.getFullYear()}`;
}

export function getMonthRange(date: Date): { from: string; to: string } {
  const year = date.getFullYear();
  const month = date.getMonth();
  const pad = (n: number) => String(n).padStart(2, '0');
  const lastDay = new Date(year, month + 1, 0).getDate();
  return {
    from: `${year}-${pad(month + 1)}-01`,
    to: `${year}-${pad(month + 1)}-${pad(lastDay)}T23:59:59`,
  };
}
