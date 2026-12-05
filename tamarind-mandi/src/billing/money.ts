/** Fixed-point money helpers — amounts stored as paise (integer) when needed; display as 2dp. */

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Invalid money value');
  }
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toPaise(rupees: number): number {
  return Math.round(roundMoney(rupees) * 100);
}

export function fromPaise(paise: number): number {
  return roundMoney(paise / 100);
}

export function formatInr(amount: number): string {
  const rounded = roundMoney(amount);
  return `₹${rounded.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function percentOf(base: number, percent: number): number {
  return roundMoney((base * percent) / 100);
}
