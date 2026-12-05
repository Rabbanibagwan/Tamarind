import type { SqlDatabase } from './types';
import { createFarmer } from './repositories/farmersRepo';
import { createVendor } from './repositories/vendorsRepo';

/**
 * Demo-only sample parties for preview / published app.
 * No merchant secrets, credentials, or real customer records.
 */
export async function seedDemoPartiesIfEmpty(db: SqlDatabase): Promise<void> {
  const farmers = await db.get<{ c: number }>('SELECT COUNT(*) as c FROM farmers');
  const vendors = await db.get<{ c: number }>('SELECT COUNT(*) as c FROM vendors');

  if ((farmers?.c ?? 0) === 0) {
    await createFarmer(db, {
      name: 'RAB',
      village: 'Demo Village',
      openingBalance: 0,
    });
  }
  if ((vendors?.c ?? 0) === 0) {
    await createVendor(db, {
      name: 'ABC',
      openingBalance: 0,
    });
  }
}
