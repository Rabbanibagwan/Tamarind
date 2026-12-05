import type { SqlDatabase } from '../types';
import type { SaleTransaction } from '../../types/models';
import { calculateFarmerPatti } from '../../billing/farmerPatti';
import { calculateVendorBill } from '../../billing/vendorBill';
import { getBillingSettings } from './settingsRepo';
import { getEntryById, getEntryByQrId } from './bagEntriesRepo';
import { newId } from '../../utils/id';
import { nowIsoUtc, todayBusinessDate } from '../../utils/businessDate';

interface SaleRow {
  id: string;
  business_date: string;
  bag_entry_id: string;
  farmer_id: string;
  vendor_id: string;
  sold_rate_per_kg: number;
  net_weight_kg: number;
  bag_count: number;
  bhada: number;
  hamali: number;
  stationery: number;
  farmer_rate_per_kg: number;
  farmer_gross: number;
  farmer_net_payable: number;
  sold_value: number;
  commission: number;
  cess: number;
  vendor_total: number;
  settings_snapshot_json: string;
  created_at: string;
}

function mapSale(row: SaleRow): SaleTransaction {
  return {
    id: row.id,
    businessDate: row.business_date,
    bagEntryId: row.bag_entry_id,
    farmerId: row.farmer_id,
    vendorId: row.vendor_id,
    soldRatePerKg: row.sold_rate_per_kg,
    netWeightKg: row.net_weight_kg,
    bagCount: row.bag_count,
    bhada: row.bhada,
    hamali: row.hamali,
    stationery: row.stationery,
    farmerRatePerKg: row.farmer_rate_per_kg,
    farmerGross: row.farmer_gross,
    farmerNetPayable: row.farmer_net_payable,
    soldValue: row.sold_value,
    commission: row.commission,
    cess: row.cess,
    vendorTotal: row.vendor_total,
    settingsSnapshotJson: row.settings_snapshot_json,
    createdAt: row.created_at,
  };
}

export async function getSaleById(
  db: SqlDatabase,
  id: string
): Promise<SaleTransaction | null> {
  const row = await db.get<SaleRow>(
    'SELECT * FROM sale_transactions WHERE id = ?',
    [id]
  );
  return row ? mapSale(row) : null;
}

export async function getSaleByBagEntryId(
  db: SqlDatabase,
  bagEntryId: string
): Promise<SaleTransaction | null> {
  const row = await db.get<SaleRow>(
    'SELECT * FROM sale_transactions WHERE bag_entry_id = ?',
    [bagEntryId]
  );
  return row ? mapSale(row) : null;
}

export async function createSaleFromEntry(
  db: SqlDatabase,
  input: {
    bagEntryId: string;
    vendorId: string;
    soldRatePerKg: number;
    bhada?: number;
    hamali?: number;
    stationery?: number;
    businessDate?: string;
  }
): Promise<{
  sale: SaleTransaction;
  alreadyBilled: boolean;
}> {
  const existingSale = await getSaleByBagEntryId(db, input.bagEntryId);
  if (existingSale) {
    return { sale: existingSale, alreadyBilled: true };
  }

  const entry = await getEntryById(db, input.bagEntryId);
  if (!entry) throw new Error('Bag entry not found');
  if (entry.status === 'cancelled') {
    throw new Error('Cannot bill a cancelled entry');
  }
  if (entry.status === 'billed') {
    const sale = await getSaleByBagEntryId(db, entry.id);
    if (sale) return { sale, alreadyBilled: true };
  }

  const settings = await getBillingSettings(db);
  const bhada = input.bhada ?? entry.bhada;
  const patti = calculateFarmerPatti({
    netWeightKg: entry.totalNet,
    soldRatePerKg: input.soldRatePerKg,
    bagCount: entry.bagCount,
    bhada,
    hamaliOverride: input.hamali,
    stationeryOverride: input.stationery,
    settings,
  });
  const vendor = calculateVendorBill({
    netWeightKg: entry.totalNet,
    soldRatePerKg: input.soldRatePerKg,
    settings,
  });

  const now = nowIsoUtc();
  const businessDate = input.businessDate ?? todayBusinessDate();
  const saleId = newId('sale');
  const pattiId = newId('patti');
  const billId = newId('vbill');
  const snapshot = JSON.stringify(settings);

  await db.withTransaction(async () => {
    // Re-check inside transaction for duplicate protection
    const dup = await db.get<{ id: string }>(
      'SELECT id FROM sale_transactions WHERE bag_entry_id = ?',
      [entry.id]
    );
    if (dup) {
      throw new Error('DUPLICATE_BILLING');
    }

    await db.run(
      `INSERT INTO sale_transactions (
        id, business_date, bag_entry_id, farmer_id, vendor_id,
        sold_rate_per_kg, net_weight_kg, bag_count, bhada, hamali, stationery,
        farmer_rate_per_kg, farmer_gross, farmer_net_payable,
        sold_value, commission, cess, vendor_total,
        settings_snapshot_json, created_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        saleId,
        businessDate,
        entry.id,
        entry.farmerId,
        input.vendorId,
        input.soldRatePerKg,
        entry.totalNet,
        entry.bagCount,
        bhada,
        patti.hamali,
        patti.stationery,
        patti.farmerRatePerKg,
        patti.grossValue,
        patti.netPayable,
        vendor.soldValue,
        vendor.commission,
        vendor.cess,
        vendor.totalReceivable,
        snapshot,
        now,
      ]
    );

    await db.run(
      `INSERT INTO farmer_pattis (id, sale_id, business_date, farmer_id, net_payable, paid_amount, created_at)
       VALUES (?,?,?,?,?,?,?)`,
      [pattiId, saleId, businessDate, entry.farmerId, patti.netPayable, 0, now]
    );

    await db.run(
      `INSERT INTO vendor_bills (id, sale_id, business_date, vendor_id, total_receivable, collected_amount, created_at)
       VALUES (?,?,?,?,?,?,?)`,
      [
        billId,
        saleId,
        businessDate,
        input.vendorId,
        vendor.totalReceivable,
        0,
        now,
      ]
    );

    await db.run(
      `UPDATE farmer_bag_entries SET status='billed', sale_id=?, updated_at=? WHERE id=?`,
      [saleId, now, entry.id]
    );

    await db.run(
      `INSERT INTO ledger_entries (id, party_type, party_id, business_date, entry_type, debit, credit, reference_type, reference_id, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        newId('ldg'),
        'farmer',
        entry.farmerId,
        businessDate,
        'farmer_payable',
        patti.netPayable,
        0,
        'sale',
        saleId,
        'Farmer Patti',
        now,
      ]
    );

    await db.run(
      `INSERT INTO ledger_entries (id, party_type, party_id, business_date, entry_type, debit, credit, reference_type, reference_id, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        newId('ldg'),
        'vendor',
        input.vendorId,
        businessDate,
        'vendor_receivable',
        vendor.totalReceivable,
        0,
        'sale',
        saleId,
        'Vendor Bill',
        now,
      ]
    );

    await db.run(
      `INSERT INTO audit_logs (id, action, entity_type, entity_id, payload_json, created_at)
       VALUES (?,?,?,?,?,?)`,
      [
        newId('aud'),
        'create_sale',
        'sale_transaction',
        saleId,
        JSON.stringify({
          bagEntryId: entry.id,
          farmerNet: patti.netPayable,
          vendorTotal: vendor.totalReceivable,
        }),
        now,
      ]
    );
  });

  const sale = await getSaleById(db, saleId);
  if (!sale) throw new Error('Failed to load sale');
  return { sale, alreadyBilled: false };
}

export async function createSaleFromQr(
  db: SqlDatabase,
  qrId: string,
  input: {
    vendorId: string;
    soldRatePerKg: number;
    bhada?: number;
    hamali?: number;
    stationery?: number;
    businessDate?: string;
  }
): Promise<{ sale: SaleTransaction; alreadyBilled: boolean; entryId: string }> {
  const entry = await getEntryByQrId(db, qrId);
  if (!entry) throw new Error('QR not found');
  const result = await createSaleFromEntry(db, {
    bagEntryId: entry.id,
    ...input,
  });
  return { ...result, entryId: entry.id };
}

export async function listSales(
  db: SqlDatabase,
  opts: { businessDate?: string; farmerId?: string; vendorId?: string } = {}
): Promise<SaleTransaction[]> {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (opts.businessDate) {
    clauses.push('business_date = ?');
    params.push(opts.businessDate);
  }
  if (opts.farmerId) {
    clauses.push('farmer_id = ?');
    params.push(opts.farmerId);
  }
  if (opts.vendorId) {
    clauses.push('vendor_id = ?');
    params.push(opts.vendorId);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await db.all<SaleRow>(
    `SELECT * FROM sale_transactions ${where} ORDER BY created_at DESC`,
    params
  );
  return rows.map(mapSale);
}

export async function getPattiBySaleId(db: SqlDatabase, saleId: string) {
  return db.get(
    `SELECT p.*, f.name as farmer_name, s.sold_rate_per_kg, s.net_weight_kg,
            s.bag_count, s.bhada, s.hamali, s.stationery, s.farmer_rate_per_kg,
            s.farmer_gross, s.farmer_net_payable, e.serial_no, e.qr_id, e.business_date as entry_date
     FROM farmer_pattis p
     JOIN sale_transactions s ON s.id = p.sale_id
     JOIN farmers f ON f.id = p.farmer_id
     JOIN farmer_bag_entries e ON e.id = s.bag_entry_id
     WHERE p.sale_id = ?`,
    [saleId]
  );
}

export async function getVendorBillBySaleId(db: SqlDatabase, saleId: string) {
  return db.get(
    `SELECT b.*, v.name as vendor_name, s.sold_rate_per_kg, s.net_weight_kg,
            s.sold_value, s.commission, s.cess, s.vendor_total, e.serial_no, e.qr_id
     FROM vendor_bills b
     JOIN sale_transactions s ON s.id = b.sale_id
     JOIN vendors v ON v.id = b.vendor_id
     JOIN farmer_bag_entries e ON e.id = s.bag_entry_id
     WHERE b.sale_id = ?`,
    [saleId]
  );
}
