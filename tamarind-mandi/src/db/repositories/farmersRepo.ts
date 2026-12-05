import type { SqlDatabase } from '../types';
import type { Farmer, PartyStatus } from '../../types/models';
import { newId } from '../../utils/id';
import { nowIsoUtc } from '../../utils/businessDate';

interface FarmerRow {
  id: string;
  name: string;
  mobile: string | null;
  village: string | null;
  address: string | null;
  opening_balance: number;
  status: PartyStatus;
  created_at: string;
  updated_at: string;
}

function mapFarmer(row: FarmerRow): Farmer {
  return {
    id: row.id,
    name: row.name,
    mobile: row.mobile,
    village: row.village,
    address: row.address,
    openingBalance: row.opening_balance,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listFarmers(
  db: SqlDatabase,
  opts?: { search?: string; activeOnly?: boolean }
): Promise<Farmer[]> {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (opts?.activeOnly) clauses.push("status = 'active'");
  if (opts?.search?.trim()) {
    clauses.push('(name LIKE ? OR mobile LIKE ? OR village LIKE ?)');
    const q = `%${opts.search.trim()}%`;
    params.push(q, q, q);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await db.all<FarmerRow>(
    `SELECT * FROM farmers ${where} ORDER BY name COLLATE NOCASE`,
    params
  );
  return rows.map(mapFarmer);
}

export async function getFarmer(
  db: SqlDatabase,
  id: string
): Promise<Farmer | null> {
  const row = await db.get<FarmerRow>('SELECT * FROM farmers WHERE id = ?', [
    id,
  ]);
  return row ? mapFarmer(row) : null;
}

export async function createFarmer(
  db: SqlDatabase,
  input: {
    name: string;
    mobile?: string | null;
    village?: string | null;
    address?: string | null;
    openingBalance?: number;
    status?: PartyStatus;
  }
): Promise<Farmer> {
  const now = nowIsoUtc();
  const farmer: Farmer = {
    id: newId('frm'),
    name: input.name.trim(),
    mobile: input.mobile?.trim() || null,
    village: input.village?.trim() || null,
    address: input.address?.trim() || null,
    openingBalance: input.openingBalance ?? 0,
    status: input.status ?? 'active',
    createdAt: now,
    updatedAt: now,
  };
  await db.run(
    `INSERT INTO farmers (id, name, mobile, village, address, opening_balance, status, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [
      farmer.id,
      farmer.name,
      farmer.mobile,
      farmer.village,
      farmer.address,
      farmer.openingBalance,
      farmer.status,
      farmer.createdAt,
      farmer.updatedAt,
    ]
  );
  if (farmer.openingBalance !== 0) {
    await db.run(
      `INSERT INTO ledger_entries (id, party_type, party_id, business_date, entry_type, debit, credit, reference_type, reference_id, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        newId('ldg'),
        'farmer',
        farmer.id,
        now.slice(0, 10),
        'opening_balance',
        farmer.openingBalance > 0 ? farmer.openingBalance : 0,
        farmer.openingBalance < 0 ? Math.abs(farmer.openingBalance) : 0,
        'farmer',
        farmer.id,
        'Opening balance',
        now,
      ]
    );
  }
  return farmer;
}

export async function updateFarmer(
  db: SqlDatabase,
  id: string,
  input: Partial<{
    name: string;
    mobile: string | null;
    village: string | null;
    address: string | null;
    openingBalance: number;
    status: PartyStatus;
  }>
): Promise<void> {
  const existing = await getFarmer(db, id);
  if (!existing) throw new Error('Farmer not found');
  const next = {
    name: input.name?.trim() ?? existing.name,
    mobile: input.mobile !== undefined ? input.mobile : existing.mobile,
    village: input.village !== undefined ? input.village : existing.village,
    address: input.address !== undefined ? input.address : existing.address,
    openingBalance: input.openingBalance ?? existing.openingBalance,
    status: input.status ?? existing.status,
  };
  await db.run(
    `UPDATE farmers SET name=?, mobile=?, village=?, address=?, opening_balance=?, status=?, updated_at=? WHERE id=?`,
    [
      next.name,
      next.mobile,
      next.village,
      next.address,
      next.openingBalance,
      next.status,
      nowIsoUtc(),
      id,
    ]
  );
}

export async function getFarmerOutstanding(
  db: SqlDatabase,
  farmerId: string
): Promise<number> {
  const row = await db.get<{ bal: number }>(
    `SELECT
      COALESCE((SELECT SUM(net_payable - paid_amount) FROM farmer_pattis WHERE farmer_id = ?), 0)
      + COALESCE((SELECT opening_balance FROM farmers WHERE id = ?), 0)
      - COALESCE((SELECT SUM(amount) FROM farmer_payments WHERE farmer_id = ?), 0)
      AS bal`,
    [farmerId, farmerId, farmerId]
  );
  return row?.bal ?? 0;
}
