export interface BillingSettingsSnapshot {
  suitSlabKg: number;
  farmerRateDeductionPercent: number;
  hamaliPerBag: number;
  defaultBhada: number;
  stationeryFlat: number;
  vendorCommissionPercent: number;
  cessPercent: number;
  currency: string;
  weightUnit: string;
  businessName: string;
  businessAddress: string;
  businessMobile: string;
  paperWidthMm: 58 | 80 | 100;
  dateFormat: string;
}

export const DEFAULT_BILLING_SETTINGS: BillingSettingsSnapshot = {
  suitSlabKg: 20,
  farmerRateDeductionPercent: 10,
  hamaliPerBag: 10,
  defaultBhada: 0,
  stationeryFlat: 10,
  vendorCommissionPercent: 2,
  cessPercent: 1,
  currency: 'INR',
  weightUnit: 'kg',
  businessName: 'Tamarind Mandi',
  businessAddress: '',
  businessMobile: '',
  paperWidthMm: 58,
  dateFormat: 'dd/MM/yyyy',
};
