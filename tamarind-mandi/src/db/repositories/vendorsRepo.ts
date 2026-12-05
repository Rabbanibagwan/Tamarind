import type { SqlDatabase } from '../types';
import type { Vendor, PartyStatus } from '../../types/models';
import { newId } from '../../utils/id';
import { nowIsoUtc } from '../../utils/businessDate';

interface VendorRow {
  id: string;
  name: string;
  mobile: string | null;
  address: string | null;
  opening_balance: number;
  status: PartyStatus;
  created_at: string;
  updated_at: string;
}

function mapVendor(row: VendorRow): Vendor {
  return {
    id: row.id,
    name: row.name,
    mobile: row.mobile,
    address: row.address,
    openingBalance: row.opening_balance,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listVendors(
  db: SqlDatabase,
  opts?: { search?: string; activeOnly?: boolean }
): Promise<Vendor[]> {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (opts?.activeOnly) clauses.push("status = 'active'");
  if (opts?.search?.trim()) {
    clauses.push('(name LIKE ? OR mobile LIKE ?)');
    const q = `%${opts.search.trim()}%`;
    params.push(q, q);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await db.all<VendorRow>(
    `SELECT * FROM vendors ${where} ORDER BY name COLLATE NOCASE`,
    params
  );
  return rows.map(mapVendor);
}

export async function getVendor(
  db: SqlDatabase,
  id: string
): Promise<Vendor | null> {
  const row = await db.get<VendorRow>('SELECT * FROM vendors WHERE id = ?', [
    id,
  ]);
  return row ? mapVendor(row) : null;
}

export async function createVendor(
  db: SqlDatabase,
  input: {
    name: string;
    mobile?: string | null;
    address?: string | null;
    openingBalance?: number;
    status?: PartyStatus;
  }
): Promise<Vendor> {
  const now = nowIsoUtc();
  const vendor: Vendor = {
    id: newId('vnd'),
    name: input.name.trim(),
    mobile: input.mobile?.trim() || null,
    address: input.address?.trim() || null,
    openingBalance: input.openingBalance ?? 0,
    status: input.status ?? 'active',
    createdAt: now,
    updatedAt: now,
  };
  await db.run(
    `INSERT INTO vendors (id, name, mobile, address, opening_balance, status, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?)`,
    [
      vendor.id,
      vendor.name,
      vendor.mobile,
      vendor.address,
      vendor.openingBalance,
      vendor.status,
      vendor.createdAt,
      vendor.updatedAt,
    ]
  );
  return vendor;
}

export async function updateVendor(
  db: SqlDatabase,
  id: string,
  input: Partial<{
    name: string;
    mobile: string | null;
    address: string | null;
    openingBalance: number;
    status: PartyStatus;
  }>
): Promise<void> {
  const existing = await getVendor(db, id);
  if (!existing) throw new Error('Vendor not found');
  const next = {
    name: input.name?.trim() ?? existing.name,
    mobile: input.mobile !== undefined ? input.mobile : existing.mobile,
    address: input.address !== undefined ? input.address : existing.address,
    openingBalance: input.openingBalance ?? existing.openingBalance,
    status: input.status ?? existing.status,
  };
  await db.run(
    `UPDATE vendors SET name=?, mobile=?, address=?, opening_balance=?, status=?, updated_at=? WHERE id=?`,
    [
      next.name,
      next.mobile,
      next.address,
      next.openingBalance,
      next.status,
      nowIsoUtc(),
      id,
    ]
  );
}

export async function getVendorOutstanding(
  db: SqlDatabase,
  vendorId: string
): Promise<number> {
  const row = await db.get<{ bal: number }>(
    `SELECT
      COALESCE((SELECT SUM(total_receivable - collected_amount) FROM vendor_bills WHERE vendor_id = ?), 0)
      + COALESCE((SELECT opening_balance FROM vendors WHERE id = ?), 0)
      - COALESCE((SELECT SUM(amount) FROM vendor_collections WHERE vendor_id = ?), 0)
      AS bal`,
    [vendorId, vendorId, vendorId]
  );
  return row?.bal ?? 0;
}
