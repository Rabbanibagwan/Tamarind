import type { SqlDatabase } from '../types';
import type {
  BagEntryStatus,
  FarmerBagEntry,
  FarmerBagWeight,
} from '../../types/models';
import { calculateEntrySuitTotals } from '../../billing/suit';
import { getBillingSettings } from './settingsRepo';
import { newId, newQrId } from '../../utils/id';
import { nowIsoUtc } from '../../utils/businessDate';

interface EntryRow {
  id: string;
  business_date: string;
  serial_no: number;
  farmer_id: string;
  bag_count: number;
  bhada: number;
  total_gross: number;
  total_suit: number;
  total_net: number;
  qr_id: string;
  qr_version: number;
  status: BagEntryStatus;
  sale_id: string | null;
  created_at: string;
  updated_at: string;
  farmer_name?: string;
}

interface WeightRow {
  id: string;
  entry_id: string;
  bag_index: number;
  weight_kg: number;
  suit_kg: number;
  net_kg: number;
}

function mapEntry(row: EntryRow): FarmerBagEntry {
  return {
    id: row.id,
    businessDate: row.business_date,
    serialNo: row.serial_no,
    farmerId: row.farmer_id,
    bagCount: row.bag_count,
    bhada: row.bhada,
    totalGross: row.total_gross,
    totalSuit: row.total_suit,
    totalNet: row.total_net,
    qrId: row.qr_id,
    qrVersion: row.qr_version,
    status: row.status,
    saleId: row.sale_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    farmerName: row.farmer_name,
  };
}

function mapWeight(row: WeightRow): FarmerBagWeight {
  return {
    id: row.id,
    entryId: row.entry_id,
    bagIndex: row.bag_index,
    weightKg: row.weight_kg,
    suitKg: row.suit_kg,
    netKg: row.net_kg,
  };
}

export async function nextSerialNo(
  db: SqlDatabase,
  businessDate: string
): Promise<number> {
  const row = await db.get<{ max_serial: number | null }>(
    'SELECT MAX(serial_no) as max_serial FROM farmer_bag_entries WHERE business_date = ?',
    [businessDate]
  );
  return (row?.max_serial ?? 0) + 1;
}

export async function getEntryById(
  db: SqlDatabase,
  id: string
): Promise<FarmerBagEntry | null> {
  const row = await db.get<EntryRow>(
    `SELECT e.*, f.name as farmer_name
     FROM farmer_bag_entries e
     JOIN farmers f ON f.id = e.farmer_id
     WHERE e.id = ?`,
    [id]
  );
  if (!row) return null;
  const entry = mapEntry(row);
  entry.weights = await getWeights(db, id);
  return entry;
}

export async function getEntryByQrId(
  db: SqlDatabase,
  qrId: string
): Promise<FarmerBagEntry | null> {
  const row = await db.get<EntryRow>(
    `SELECT e.*, f.name as farmer_name
     FROM farmer_bag_entries e
     JOIN farmers f ON f.id = e.farmer_id
     WHERE e.qr_id = ?`,
    [qrId]
  );
  if (!row) return null;
  const entry = mapEntry(row);
  entry.weights = await getWeights(db, entry.id);
  return entry;
}

export async function findEntryByDateSerial(
  db: SqlDatabase,
  businessDate: string,
  serialNo: number
): Promise<FarmerBagEntry | null> {
  const row = await db.get<EntryRow>(
    `SELECT e.*, f.name as farmer_name
     FROM farmer_bag_entries e
     JOIN farmers f ON f.id = e.farmer_id
     WHERE e.business_date = ? AND e.serial_no = ?`,
    [businessDate, serialNo]
  );
  if (!row) return null;
  const entry = mapEntry(row);
  entry.weights = await getWeights(db, entry.id);
  return entry;
}

async function getWeights(
  db: SqlDatabase,
  entryId: string
): Promise<FarmerBagWeight[]> {
  const rows = await db.all<WeightRow>(
    'SELECT * FROM farmer_bag_weights WHERE entry_id = ? ORDER BY bag_index',
    [entryId]
  );
  return rows.map(mapWeight);
}

export async function listBagEntries(
  db: SqlDatabase,
  opts: {
    businessDate?: string;
    status?: BagEntryStatus | BagEntryStatus[];
    farmerId?: string;
    search?: string;
  } = {}
): Promise<FarmerBagEntry[]> {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (opts.businessDate) {
    clauses.push('e.business_date = ?');
    params.push(opts.businessDate);
  }
  if (opts.status) {
    const statuses = Array.isArray(opts.status) ? opts.status : [opts.status];
    clauses.push(`e.status IN (${statuses.map(() => '?').join(',')})`);
    params.push(...statuses);
  }
  if (opts.farmerId) {
    clauses.push('e.farmer_id = ?');
    params.push(opts.farmerId);
  }
  if (opts.search?.trim()) {
    clauses.push('(f.name LIKE ? OR CAST(e.serial_no AS TEXT) LIKE ?)');
    const q = `%${opts.search.trim()}%`;
    params.push(q, q);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await db.all<EntryRow>(
    `SELECT e.*, f.name as farmer_name
     FROM farmer_bag_entries e
     JOIN farmers f ON f.id = e.farmer_id
     ${where}
     ORDER BY e.business_date DESC, e.serial_no DESC`,
    params
  );
  return rows.map(mapEntry);
}

export async function createBagEntry(
  db: SqlDatabase,
  input: {
    businessDate: string;
    serialNo: number;
    farmerId: string;
    bagCount: number;
    bhada: number;
    weights: number[];
  }
): Promise<FarmerBagEntry> {
  if (input.weights.length !== input.bagCount) {
    throw new Error('Weight count must match bag count');
  }
  const existing = await findEntryByDateSerial(
    db,
    input.businessDate,
    input.serialNo
  );
  if (existing) {
    throw new Error(
      `Serial ${input.serialNo} already exists for ${input.businessDate}`
    );
  }
  const settings = await getBillingSettings(db);
  const totals = calculateEntrySuitTotals(input.weights, settings.suitSlabKg);
  const now = nowIsoUtc();
  const id = newId('bag');
  const qrId = newQrId(input.businessDate, input.serialNo);

  await db.withTransaction(async () => {
    await db.run(
      `INSERT INTO farmer_bag_entries (
        id, business_date, serial_no, farmer_id, bag_count, bhada,
        total_gross, total_suit, total_net, qr_id, qr_version, status,
        sale_id, created_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        input.businessDate,
        input.serialNo,
        input.farmerId,
        input.bagCount,
        input.bhada,
        totals.totalGross,
        totals.totalSuit,
        totals.totalNet,
        qrId,
        1,
        'pending',
        null,
        now,
        now,
      ]
    );
    for (let i = 0; i < totals.bags.length; i++) {
      const bag = totals.bags[i];
      await db.run(
        `INSERT INTO farmer_bag_weights (id, entry_id, bag_index, weight_kg, suit_kg, net_kg)
         VALUES (?,?,?,?,?,?)`,
        [newId('wgt'), id, i + 1, bag.weight, bag.suit, bag.net]
      );
    }
    await db.run(
      `INSERT INTO audit_logs (id, action, entity_type, entity_id, payload_json, created_at)
       VALUES (?,?,?,?,?,?)`,
      [
        newId('aud'),
        'create',
        'farmer_bag_entry',
        id,
        JSON.stringify({ serialNo: input.serialNo, qrId }),
        now,
      ]
    );
  });

  const entry = await getEntryById(db, id);
  if (!entry) throw new Error('Failed to load created entry');
  return entry;
}

export async function updatePendingBagEntry(
  db: SqlDatabase,
  id: string,
  input: {
    serialNo?: number;
    farmerId?: string;
    bhada?: number;
    weights?: number[];
  }
): Promise<FarmerBagEntry> {
  const existing = await getEntryById(db, id);
  if (!existing) throw new Error('Entry not found');
  if (existing.status !== 'pending') {
    throw new Error('Only pending entries can be edited');
  }
  const serialNo = input.serialNo ?? existing.serialNo;
  if (serialNo !== existing.serialNo) {
    const clash = await findEntryByDateSerial(
      db,
      existing.businessDate,
      serialNo
    );
    if (clash && clash.id !== id) {
      throw new Error(`Serial ${serialNo} already exists`);
    }
  }
  const weights =
    input.weights ?? existing.weights!.map((w) => w.weightKg);
  const settings = await getBillingSettings(db);
  const totals = calculateEntrySuitTotals(weights, settings.suitSlabKg);
  const now = nowIsoUtc();

  await db.withTransaction(async () => {
    await db.run(
      `UPDATE farmer_bag_entries SET
        serial_no=?, farmer_id=?, bag_count=?, bhada=?,
        total_gross=?, total_suit=?, total_net=?, updated_at=?
       WHERE id=?`,
      [
        serialNo,
        input.farmerId ?? existing.farmerId,
        weights.length,
        input.bhada ?? existing.bhada,
        totals.totalGross,
        totals.totalSuit,
        totals.totalNet,
        now,
        id,
      ]
    );
    await db.run('DELETE FROM farmer_bag_weights WHERE entry_id = ?', [id]);
    for (let i = 0; i < totals.bags.length; i++) {
      const bag = totals.bags[i];
      await db.run(
        `INSERT INTO farmer_bag_weights (id, entry_id, bag_index, weight_kg, suit_kg, net_kg)
         VALUES (?,?,?,?,?,?)`,
        [newId('wgt'), id, i + 1, bag.weight, bag.suit, bag.net]
      );
    }
  });

  const updated = await getEntryById(db, id);
  if (!updated) throw new Error('Failed to reload entry');
  return updated;
}

export async function cancelBagEntry(
  db: SqlDatabase,
  id: string,
  reason: string
): Promise<void> {
  const existing = await getEntryById(db, id);
  if (!existing) throw new Error('Entry not found');
  if (existing.status === 'cancelled') return;
  if (existing.status === 'billed') {
    await db.run(
      `INSERT INTO audit_logs (id, action, entity_type, entity_id, payload_json, created_at)
       VALUES (?,?,?,?,?,?)`,
      [
        newId('aud'),
        'cancel_billed_request',
        'farmer_bag_entry',
        id,
        JSON.stringify({ reason }),
        nowIsoUtc(),
      ]
    );
    throw new Error(
      'Billed entries require controlled cancel — mark via audit; sale already posted'
    );
  }
  await db.run(
    `UPDATE farmer_bag_entries SET status='cancelled', updated_at=? WHERE id=?`,
    [nowIsoUtc(), id]
  );
  await db.run(
    `INSERT INTO audit_logs (id, action, entity_type, entity_id, payload_json, created_at)
     VALUES (?,?,?,?,?,?)`,
    [
      newId('aud'),
      'cancel',
      'farmer_bag_entry',
      id,
      JSON.stringify({ reason }),
      nowIsoUtc(),
    ]
  );
}
