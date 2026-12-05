import type { SqlDatabase } from '../db/types';

export const REPORT_CATALOG = [
  { id: 'daily_closing', title: 'Daily Closing' },
  { id: 'bag_entries', title: 'Bag Entry Register' },
  { id: 'pending_bags', title: 'Pending / Unsold Bags' },
  { id: 'farmer_pattis', title: 'Farmer Patti Register' },
  { id: 'vendor_bills', title: 'Vendor Bills Register' },
  { id: 'farmer_payments', title: 'Farmer Payments' },
  { id: 'vendor_collections', title: 'Vendor Collections' },
  { id: 'farmer_outstanding', title: 'Farmer Outstanding Payable' },
  { id: 'vendor_outstanding', title: 'Vendor Outstanding Receivable' },
  { id: 'sales_summary', title: 'Sales Summary' },
  { id: 'bhada_summary', title: 'Bhada Summary' },
  { id: 'hamali_stationery', title: 'Hamali & Stationery' },
  { id: 'commission_cess', title: 'Commission & Cess' },
  { id: 'audit_log', title: 'Audit Log' },
] as const;

export type ReportId = (typeof REPORT_CATALOG)[number]['id'];

export interface DailyClosingReport {
  businessDate: string;
  totalBags: number;
  totalGross: number;
  totalSuit: number;
  totalNet: number;
  totalBhada: number;
  pendingBags: number;
  billedBags: number;
  soldValue: number;
  commission: number;
  cess: number;
  vendorReceivable: number;
  farmerPayable: number;
  farmerPayments: number;
  vendorCollections: number;
  hamali: number;
  stationery: number;
  /** Explicit: not labeled merchant profit */
  netSpread: number;
}

export async function buildDailyClosing(
  db: SqlDatabase,
  businessDate: string
): Promise<DailyClosingReport> {
  const bags = await db.get<{
    total_bags: number;
    total_gross: number;
    total_suit: number;
    total_net: number;
    total_bhada: number;
  }>(
    `SELECT
      COALESCE(SUM(bag_count),0) as total_bags,
      COALESCE(SUM(total_gross),0) as total_gross,
      COALESCE(SUM(total_suit),0) as total_suit,
      COALESCE(SUM(total_net),0) as total_net,
      COALESCE(SUM(bhada),0) as total_bhada
     FROM farmer_bag_entries
     WHERE business_date = ? AND status != 'cancelled'`,
    [businessDate]
  );
  const pending = await db.get<{ v: number }>(
    `SELECT COALESCE(SUM(bag_count),0) as v FROM farmer_bag_entries
     WHERE business_date = ? AND status = 'pending'`,
    [businessDate]
  );
  const billed = await db.get<{ v: number }>(
    `SELECT COALESCE(SUM(bag_count),0) as v FROM farmer_bag_entries
     WHERE business_date = ? AND status = 'billed'`,
    [businessDate]
  );
  const sales = await db.get<{
    sold_value: number;
    commission: number;
    cess: number;
    vendor_total: number;
    farmer_payable: number;
    hamali: number;
    stationery: number;
  }>(
    `SELECT
      COALESCE(SUM(sold_value),0) as sold_value,
      COALESCE(SUM(commission),0) as commission,
      COALESCE(SUM(cess),0) as cess,
      COALESCE(SUM(vendor_total),0) as vendor_total,
      COALESCE(SUM(farmer_net_payable),0) as farmer_payable,
      COALESCE(SUM(hamali),0) as hamali,
      COALESCE(SUM(stationery),0) as stationery
     FROM sale_transactions WHERE business_date = ?`,
    [businessDate]
  );
  const payments = await db.get<{ v: number }>(
    `SELECT COALESCE(SUM(amount),0) as v FROM farmer_payments WHERE business_date = ?`,
    [businessDate]
  );
  const collections = await db.get<{ v: number }>(
    `SELECT COALESCE(SUM(amount),0) as v FROM vendor_collections WHERE business_date = ?`,
    [businessDate]
  );

  const soldValue = sales?.sold_value ?? 0;
  const farmerPayable = sales?.farmer_payable ?? 0;
  const commission = sales?.commission ?? 0;
  const cess = sales?.cess ?? 0;
  const hamali = sales?.hamali ?? 0;
  const stationery = sales?.stationery ?? 0;
  const bhada = bags?.total_bhada ?? 0;

  // Spread between vendor receivable components and farmer side — NOT labeled merchant profit
  const netSpread =
    soldValue + commission + cess - farmerPayable - hamali - stationery - bhada;

  return {
    businessDate,
    totalBags: bags?.total_bags ?? 0,
    totalGross: bags?.total_gross ?? 0,
    totalSuit: bags?.total_suit ?? 0,
    totalNet: bags?.total_net ?? 0,
    totalBhada: bhada,
    pendingBags: pending?.v ?? 0,
    billedBags: billed?.v ?? 0,
    soldValue,
    commission,
    cess,
    vendorReceivable: sales?.vendor_total ?? 0,
    farmerPayable,
    farmerPayments: payments?.v ?? 0,
    vendorCollections: collections?.v ?? 0,
    hamali,
    stationery,
    netSpread,
  };
}

export async function runReport(
  db: SqlDatabase,
  reportId: ReportId,
  fromDate: string,
  toDate: string
): Promise<Record<string, unknown>[]> {
  switch (reportId) {
    case 'daily_closing': {
      const r = await buildDailyClosing(db, fromDate);
      return [r as unknown as Record<string, unknown>];
    }
    case 'bag_entries':
      return db.all(
        `SELECT e.business_date, e.serial_no, f.name as farmer, e.bag_count,
                e.total_gross, e.total_suit, e.total_net, e.bhada, e.status, e.qr_id
         FROM farmer_bag_entries e JOIN farmers f ON f.id = e.farmer_id
         WHERE e.business_date BETWEEN ? AND ?
         ORDER BY e.business_date, e.serial_no`,
        [fromDate, toDate]
      );
    case 'pending_bags':
      return db.all(
        `SELECT e.business_date, e.serial_no, f.name as farmer, e.bag_count,
                e.total_net, e.bhada, e.qr_id
         FROM farmer_bag_entries e JOIN farmers f ON f.id = e.farmer_id
         WHERE e.status = 'pending' AND e.business_date BETWEEN ? AND ?
         ORDER BY e.business_date, e.serial_no`,
        [fromDate, toDate]
      );
    case 'farmer_pattis':
      return db.all(
        `SELECT p.business_date, f.name as farmer, p.net_payable, p.paid_amount,
                (p.net_payable - p.paid_amount) as outstanding, s.sold_rate_per_kg
         FROM farmer_pattis p
         JOIN farmers f ON f.id = p.farmer_id
         JOIN sale_transactions s ON s.id = p.sale_id
         WHERE p.business_date BETWEEN ? AND ?
         ORDER BY p.business_date`,
        [fromDate, toDate]
      );
    case 'vendor_bills':
      return db.all(
        `SELECT b.business_date, v.name as vendor, b.total_receivable, b.collected_amount,
                (b.total_receivable - b.collected_amount) as outstanding
         FROM vendor_bills b JOIN vendors v ON v.id = b.vendor_id
         WHERE b.business_date BETWEEN ? AND ?
         ORDER BY b.business_date`,
        [fromDate, toDate]
      );
    case 'farmer_payments':
      return db.all(
        `SELECT p.business_date, f.name as farmer, p.amount, p.method, p.reference, p.notes
         FROM farmer_payments p JOIN farmers f ON f.id = p.farmer_id
         WHERE p.business_date BETWEEN ? AND ?
         ORDER BY p.business_date`,
        [fromDate, toDate]
      );
    case 'vendor_collections':
      return db.all(
        `SELECT c.business_date, v.name as vendor, c.amount, c.method, c.reference
         FROM vendor_collections c JOIN vendors v ON v.id = c.vendor_id
         WHERE c.business_date BETWEEN ? AND ?
         ORDER BY c.business_date`,
        [fromDate, toDate]
      );
    case 'farmer_outstanding':
      return db.all(
        `SELECT f.name as farmer,
           COALESCE(SUM(p.net_payable - p.paid_amount),0) + f.opening_balance
           - COALESCE((SELECT SUM(amount) FROM farmer_payments fp WHERE fp.farmer_id = f.id),0)
           as outstanding
         FROM farmers f
         LEFT JOIN farmer_pattis p ON p.farmer_id = f.id
         GROUP BY f.id
         HAVING outstanding != 0
         ORDER BY f.name`
      );
    case 'vendor_outstanding':
      return db.all(
        `SELECT v.name as vendor,
           COALESCE(SUM(b.total_receivable - b.collected_amount),0) + v.opening_balance
           - COALESCE((SELECT SUM(amount) FROM vendor_collections vc WHERE vc.vendor_id = v.id),0)
           as outstanding
         FROM vendors v
         LEFT JOIN vendor_bills b ON b.vendor_id = v.id
         GROUP BY v.id
         HAVING outstanding != 0
         ORDER BY v.name`
      );
    case 'sales_summary':
      return db.all(
        `SELECT business_date,
           COUNT(*) as sales_count,
           SUM(net_weight_kg) as net_weight,
           SUM(sold_value) as sold_value,
           SUM(farmer_net_payable) as farmer_payable,
           SUM(vendor_total) as vendor_total
         FROM sale_transactions
         WHERE business_date BETWEEN ? AND ?
         GROUP BY business_date ORDER BY business_date`,
        [fromDate, toDate]
      );
    case 'bhada_summary':
      return db.all(
        `SELECT business_date, SUM(bhada) as total_bhada, SUM(bag_count) as bags
         FROM farmer_bag_entries
         WHERE status != 'cancelled' AND business_date BETWEEN ? AND ?
         GROUP BY business_date ORDER BY business_date`,
        [fromDate, toDate]
      );
    case 'hamali_stationery':
      return db.all(
        `SELECT business_date, SUM(hamali) as hamali, SUM(stationery) as stationery
         FROM sale_transactions
         WHERE business_date BETWEEN ? AND ?
         GROUP BY business_date ORDER BY business_date`,
        [fromDate, toDate]
      );
    case 'commission_cess':
      return db.all(
        `SELECT business_date, SUM(commission) as commission, SUM(cess) as cess,
                SUM(sold_value) as sold_value
         FROM sale_transactions
         WHERE business_date BETWEEN ? AND ?
         GROUP BY business_date ORDER BY business_date`,
        [fromDate, toDate]
      );
    case 'audit_log':
      return db.all(
        `SELECT created_at, action, entity_type, entity_id, payload_json
         FROM audit_logs
         WHERE substr(created_at,1,10) BETWEEN ? AND ?
         ORDER BY created_at DESC`,
        [fromDate, toDate]
      );
    default:
      throw new Error(`Unknown report: ${reportId}`);
  }
}
