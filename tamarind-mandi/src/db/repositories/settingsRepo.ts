import type { SqlDatabase } from '../types';
import type { BillingSettingsSnapshot } from '../../billing/settingsDefaults';
import { DEFAULT_BILLING_SETTINGS } from '../../billing/settingsDefaults';
import { nowIsoUtc } from '../../utils/businessDate';

interface SettingsRow {
  suit_slab_kg: number;
  farmer_rate_deduction_percent: number;
  hamali_per_bag: number;
  default_bhada: number;
  stationery_flat: number;
  vendor_commission_percent: number;
  cess_percent: number;
  currency: string;
  weight_unit: string;
  business_name: string;
  business_address: string;
  business_mobile: string;
  paper_width_mm: number;
  date_format: string;
}

function mapRow(row: SettingsRow | null): BillingSettingsSnapshot {
  if (!row) return { ...DEFAULT_BILLING_SETTINGS };
  return {
    suitSlabKg: row.suit_slab_kg,
    farmerRateDeductionPercent: row.farmer_rate_deduction_percent,
    hamaliPerBag: row.hamali_per_bag,
    defaultBhada: row.default_bhada,
    stationeryFlat: row.stationery_flat,
    vendorCommissionPercent: row.vendor_commission_percent,
    cessPercent: row.cess_percent,
    currency: row.currency,
    weightUnit: row.weight_unit,
    businessName: row.business_name,
    businessAddress: row.business_address,
    businessMobile: row.business_mobile,
    paperWidthMm: row.paper_width_mm as 58 | 80 | 100,
    dateFormat: row.date_format,
  };
}

export async function getBillingSettings(
  db: SqlDatabase
): Promise<BillingSettingsSnapshot> {
  const row = await db.get<SettingsRow>(
    'SELECT * FROM business_settings WHERE id = 1'
  );
  return mapRow(row);
}

export async function updateBillingSettings(
  db: SqlDatabase,
  settings: BillingSettingsSnapshot
): Promise<void> {
  await db.run(
    `UPDATE business_settings SET
      suit_slab_kg=?, farmer_rate_deduction_percent=?, hamali_per_bag=?,
      default_bhada=?, stationery_flat=?, vendor_commission_percent=?,
      cess_percent=?, currency=?, weight_unit=?, business_name=?,
      business_address=?, business_mobile=?, paper_width_mm=?, date_format=?,
      updated_at=?
     WHERE id=1`,
    [
      settings.suitSlabKg,
      settings.farmerRateDeductionPercent,
      settings.hamaliPerBag,
      settings.defaultBhada,
      settings.stationeryFlat,
      settings.vendorCommissionPercent,
      settings.cessPercent,
      settings.currency,
      settings.weightUnit,
      settings.businessName,
      settings.businessAddress,
      settings.businessMobile,
      settings.paperWidthMm,
      settings.dateFormat,
      nowIsoUtc(),
    ]
  );
}
