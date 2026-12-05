import { roundMoney } from './money';
import type { BillingSettingsSnapshot } from './settingsDefaults';
import { DEFAULT_BILLING_SETTINGS } from './settingsDefaults';

export interface FarmerPattiInput {
  netWeightKg: number;
  soldRatePerKg: number;
  bagCount: number;
  bhada: number;
  hamaliOverride?: number;
  stationeryOverride?: number;
  settings?: Partial<BillingSettingsSnapshot>;
}

export interface FarmerPattiResult {
  farmerRatePerKg: number;
  grossValue: number;
  hamali: number;
  bhada: number;
  stationery: number;
  totalDeductions: number;
  netPayable: number;
}

/**
 * Farmer rate = sold × (1 − deduction%). Default deduction 10% → sold × 0.90
 * Net payable = netWeight × farmerRate − hamali − bhada − stationery
 * Mandatory check: 58×180=10440; −20−30−10 → 10380
 */
export function calculateFarmerPatti(input: FarmerPattiInput): FarmerPattiResult {
  const settings = { ...DEFAULT_BILLING_SETTINGS, ...input.settings };
  const { netWeightKg, soldRatePerKg, bagCount } = input;

  if (!Number.isFinite(netWeightKg) || netWeightKg < 0) {
    throw new Error('Invalid net weight');
  }
  if (!Number.isFinite(soldRatePerKg) || soldRatePerKg < 0) {
    throw new Error('Invalid sold rate');
  }
  if (!Number.isFinite(bagCount) || bagCount < 0) {
    throw new Error('Invalid bag count');
  }

  const farmerRatePerKg = roundMoney(
    soldRatePerKg * (1 - settings.farmerRateDeductionPercent / 100)
  );
  const grossValue = roundMoney(netWeightKg * farmerRatePerKg);
  const hamali = roundMoney(
    input.hamaliOverride ?? settings.hamaliPerBag * bagCount
  );
  const bhada = roundMoney(input.bhada);
  const stationery = roundMoney(
    input.stationeryOverride ?? settings.stationeryFlat
  );
  const totalDeductions = roundMoney(hamali + bhada + stationery);
  const netPayable = roundMoney(grossValue - totalDeductions);

  return {
    farmerRatePerKg,
    grossValue,
    hamali,
    bhada,
    stationery,
    totalDeductions,
    netPayable,
  };
}
