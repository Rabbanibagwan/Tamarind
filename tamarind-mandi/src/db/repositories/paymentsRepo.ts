import type { SqlDatabase } from '../types';
import type { FarmerPayment, PaymentMethod, VendorCollection } from '../../types/models';
import { newId } from '../../utils/id';
import { nowIsoUtc } from '../../utils/businessDate';

export async function createFarmerPayment(
  db: SqlDatabase,
  input: {
    farmerId: string;
    businessDate: string;
    amount: number;
    method: PaymentMethod;
    reference?: string | null;
    notes?: string | null;
  }
): Promise<FarmerPayment> {
  if (input.amount <= 0) throw new Error('Amount must be positive');
  const now = nowIsoUtc();
  const payment: FarmerPayment = {
    id: newId('fpay'),
    farmerId: input.farmerId,
    businessDate: input.businessDate,
    amount: input.amount,
    method: input.method,
    reference: input.reference ?? null,
    notes: input.notes ?? null,
    createdAt: now,
  };

  await db.withTransaction(async () => {
    await db.run(
      `INSERT INTO farmer_payments (id, farmer_id, business_date, amount, method, reference, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      [
        payment.id,
        payment.farmerId,
        payment.businessDate,
        payment.amount,
        payment.method,
        payment.reference,
        payment.notes,
        payment.createdAt,
      ]
    );
    // Allocate FIFO to unpaid pattis
    let remaining = input.amount;
    const pattis = await db.all<{ id: string; due: number }>(
      `SELECT id, (net_payable - paid_amount) as due FROM farmer_pattis
       WHERE farmer_id = ? AND (net_payable - paid_amount) > 0.0001
       ORDER BY business_date, created_at`,
      [input.farmerId]
    );
    for (const p of pattis) {
      if (remaining <= 0) break;
      const apply = Math.min(remaining, p.due);
      await db.run(
        'UPDATE farmer_pattis SET paid_amount = paid_amount + ? WHERE id = ?',
        [apply, p.id]
      );
      remaining -= apply;
    }
    await db.run(
      `INSERT INTO ledger_entries (id, party_type, party_id, business_date, entry_type, debit, credit, reference_type, reference_id, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        newId('ldg'),
        'farmer',
        input.farmerId,
        input.businessDate,
        'farmer_payment',
        0,
        input.amount,
        'farmer_payment',
        payment.id,
        input.notes,
        now,
      ]
    );
  });

  return payment;
}

export async function createVendorCollection(
  db: SqlDatabase,
  input: {
    vendorId: string;
    businessDate: string;
    amount: number;
    method: PaymentMethod;
    reference?: string | null;
    notes?: string | null;
  }
): Promise<VendorCollection> {
  if (input.amount <= 0) throw new Error('Amount must be positive');
  const now = nowIsoUtc();
  const collection: VendorCollection = {
    id: newId('vcoll'),
    vendorId: input.vendorId,
    businessDate: input.businessDate,
    amount: input.amount,
    method: input.method,
    reference: input.reference ?? null,
    notes: input.notes ?? null,
    createdAt: now,
  };

  await db.withTransaction(async () => {
    await db.run(
      `INSERT INTO vendor_collections (id, vendor_id, business_date, amount, method, reference, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      [
        collection.id,
        collection.vendorId,
        collection.businessDate,
        collection.amount,
        collection.method,
        collection.reference,
        collection.notes,
        collection.createdAt,
      ]
    );
    let remaining = input.amount;
    const bills = await db.all<{ id: string; due: number }>(
      `SELECT id, (total_receivable - collected_amount) as due FROM vendor_bills
       WHERE vendor_id = ? AND (total_receivable - collected_amount) > 0.0001
       ORDER BY business_date, created_at`,
      [input.vendorId]
    );
    for (const b of bills) {
      if (remaining <= 0) break;
      const apply = Math.min(remaining, b.due);
      await db.run(
        'UPDATE vendor_bills SET collected_amount = collected_amount + ? WHERE id = ?',
        [apply, b.id]
      );
      remaining -= apply;
    }
    await db.run(
      `INSERT INTO ledger_entries (id, party_type, party_id, business_date, entry_type, debit, credit, reference_type, reference_id, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        newId('ldg'),
        'vendor',
        input.vendorId,
        input.businessDate,
        'vendor_collection',
        0,
        input.amount,
        'vendor_collection',
        collection.id,
        input.notes,
        now,
      ]
    );
  });

  return collection;
}

export async function listFarmerPayments(
  db: SqlDatabase,
  opts: { farmerId?: string; businessDate?: string } = {}
): Promise<FarmerPayment[]> {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (opts.farmerId) {
    clauses.push('farmer_id = ?');
    params.push(opts.farmerId);
  }
  if (opts.businessDate) {
    clauses.push('business_date = ?');
    params.push(opts.businessDate);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await db.all<{
    id: string;
    farmer_id: string;
    business_date: string;
    amount: number;
    method: PaymentMethod;
    reference: string | null;
    notes: string | null;
    created_at: string;
  }>(
    `SELECT * FROM farmer_payments ${where} ORDER BY created_at DESC`,
    params
  );
  return rows.map((r) => ({
    id: r.id,
    farmerId: r.farmer_id,
    businessDate: r.business_date,
    amount: r.amount,
    method: r.method,
    reference: r.reference,
    notes: r.notes,
    createdAt: r.created_at,
  }));
}

export async function listVendorCollections(
  db: SqlDatabase,
  opts: { vendorId?: string; businessDate?: string } = {}
): Promise<VendorCollection[]> {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (opts.vendorId) {
    clauses.push('vendor_id = ?');
    params.push(opts.vendorId);
  }
  if (opts.businessDate) {
    clauses.push('business_date = ?');
    params.push(opts.businessDate);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await db.all<{
    id: string;
    vendor_id: string;
    business_date: string;
    amount: number;
    method: PaymentMethod;
    reference: string | null;
    notes: string | null;
    created_at: string;
  }>(
    `SELECT * FROM vendor_collections ${where} ORDER BY created_at DESC`,
    params
  );
  return rows.map((r) => ({
    id: r.id,
    vendorId: r.vendor_id,
    businessDate: r.business_date,
    amount: r.amount,
    method: r.method,
    reference: r.reference,
    notes: r.notes,
    createdAt: r.created_at,
  }));
}
