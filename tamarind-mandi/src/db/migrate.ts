import { DB_VERSION, MIGRATION_SQL } from './migrations';
import type { SqlDatabase } from './types';
import { DEFAULT_BILLING_SETTINGS } from '../billing/settingsDefaults';
import { nowIsoUtc } from '../utils/businessDate';

export async function migrateDatabase(db: SqlDatabase): Promise<void> {
  await db.exec(MIGRATION_SQL);
  const row = await db.get<{ version: number }>(
    'SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1'
  );
  if (!row || row.version < DB_VERSION) {
    const now = nowIsoUtc();
    await db.run(
      `INSERT OR IGNORE INTO business_settings (
        id, suit_slab_kg, farmer_rate_deduction_percent, hamali_per_bag,
        default_bhada, stationery_flat, vendor_commission_percent, cess_percent,
        currency, weight_unit, business_name, business_address, business_mobile,
        paper_width_mm, date_format, updated_at
      ) VALUES (1,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        DEFAULT_BILLING_SETTINGS.suitSlabKg,
        DEFAULT_BILLING_SETTINGS.farmerRateDeductionPercent,
        DEFAULT_BILLING_SETTINGS.hamaliPerBag,
        DEFAULT_BILLING_SETTINGS.defaultBhada,
        DEFAULT_BILLING_SETTINGS.stationeryFlat,
        DEFAULT_BILLING_SETTINGS.vendorCommissionPercent,
        DEFAULT_BILLING_SETTINGS.cessPercent,
        DEFAULT_BILLING_SETTINGS.currency,
        DEFAULT_BILLING_SETTINGS.weightUnit,
        DEFAULT_BILLING_SETTINGS.businessName,
        DEFAULT_BILLING_SETTINGS.businessAddress,
        DEFAULT_BILLING_SETTINGS.businessMobile,
        DEFAULT_BILLING_SETTINGS.paperWidthMm,
        DEFAULT_BILLING_SETTINGS.dateFormat,
        now,
      ]
    );
    await db.run(
      `INSERT OR IGNORE INTO printer_settings (id, paper_width_mm, auto_cut, left_margin, updated_at)
       VALUES (1, 58, 1, 0, ?)`,
      [now]
    );
    await db.run(
      'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
      [DB_VERSION, now]
    );
  }
}
