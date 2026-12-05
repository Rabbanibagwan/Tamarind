import { percentOf, roundMoney } from './money';
import type { BillingSettingsSnapshot } from './settingsDefaults';
import { DEFAULT_BILLING_SETTINGS } from './settingsDefaults';

export interface VendorBillInput {
  netWeightKg: number;
  soldRatePerKg: number;
  settings?: Partial<BillingSettingsSnapshot>;
}

export interface VendorBillResult {
  soldValue: number;
  commission: number;
  cess: number;
  totalReceivable: number;
}

/**
 * Sold value = net × sold rate
 * Commission = 2% of sold value
 * Cess = 1% of sold value (independent, not on sold+commission)
 * Total = sold + commission + cess
 * Mandatory: 11600 + 232 + 116 = 11948
 * No GST / Hamali / Bhada on vendor bill.
 */
export function calculateVendorBill(input: VendorBillInput): VendorBillResult {
  const settings = { ...DEFAULT_BILLING_SETTINGS, ...input.settings };
  const { netWeightKg, soldRatePerKg } = input;

  if (!Number.isFinite(netWeightKg) || netWeightKg < 0) {
    throw new Error('Invalid net weight');
  }
  if (!Number.isFinite(soldRatePerKg) || soldRatePerKg < 0) {
    throw new Error('Invalid sold rate');
  }

  const soldValue = roundMoney(netWeightKg * soldRatePerKg);
  const commission = percentOf(soldValue, settings.vendorCommissionPercent);
  const cess = percentOf(soldValue, settings.cessPercent);
  const totalReceivable = roundMoney(soldValue + commission + cess);

  return { soldValue, commission, cess, totalReceivable };
}
