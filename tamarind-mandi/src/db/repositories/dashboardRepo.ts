import type { SqlDatabase } from '../types';
import type { DashboardTotals } from '../../types/models';

export async function getDashboardTotals(
  db: SqlDatabase,
  businessDate: string
): Promise<DashboardTotals> {
  const payable = await db.get<{ v: number }>(
    `SELECT COALESCE(SUM(farmer_net_payable), 0) as v
     FROM sale_transactions WHERE business_date = ?`,
    [businessDate]
  );
  const sold = await db.get<{ v: number }>(
    `SELECT COALESCE(SUM(sold_value), 0) as v
     FROM sale_transactions WHERE business_date = ?`,
    [businessDate]
  );
  const bhada = await db.get<{ v: number }>(
    `SELECT COALESCE(SUM(bhada), 0) as v
     FROM farmer_bag_entries
     WHERE business_date = ? AND status != 'cancelled'`,
    [businessDate]
  );
  const bags = await db.get<{ v: number }>(
    `SELECT COALESCE(SUM(bag_count), 0) as v
     FROM farmer_bag_entries
     WHERE business_date = ? AND status != 'cancelled'`,
    [businessDate]
  );
  return {
    netPayableToFarmers: payable?.v ?? 0,
    totalSoldValue: sold?.v ?? 0,
    totalBhada: bhada?.v ?? 0,
    totalBags: bags?.v ?? 0,
  };
}
