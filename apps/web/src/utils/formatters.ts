// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
const unavailable = '—';

export const formatPercentage = (
  decimal: number | null | undefined,
  fractionDigits = 1,
): string => {
  if (decimal === null || decimal === undefined || !Number.isFinite(decimal)) return unavailable;
  const percentage = decimal * 100;
  const sign = percentage > 0 ? '+' : '';
  return `${sign}${percentage.toFixed(fractionDigits)}%`;
};

export const formatCurrency = (value: number | null | undefined, currency = 'USD'): string => {
  if (value === null || value === undefined || !Number.isFinite(value)) return unavailable;
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value);
};

export const formatInteger = (value: number | null | undefined): string =>
  value === null || value === undefined || !Number.isFinite(value)
    ? unavailable
    : new Intl.NumberFormat().format(Math.trunc(value));

export const formatDecimal = (value: number | null | undefined, fractionDigits = 2): string =>
  value === null || value === undefined || !Number.isFinite(value)
    ? unavailable
    : value.toFixed(fractionDigits);

export const formatTimestamp = (value: string | null | undefined): string => {
  if (value === null || value === undefined) return unavailable;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return unavailable;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    date,
  );
};
