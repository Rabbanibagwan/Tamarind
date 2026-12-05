export const DB_NAME = 'tamarind_mandi.db';
export const DB_VERSION = 1;

export const MIGRATION_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY NOT NULL,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS business_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  suit_slab_kg REAL NOT NULL DEFAULT 20,
  farmer_rate_deduction_percent REAL NOT NULL DEFAULT 10,
  hamali_per_bag REAL NOT NULL DEFAULT 10,
  default_bhada REAL NOT NULL DEFAULT 0,
  stationery_flat REAL NOT NULL DEFAULT 10,
  vendor_commission_percent REAL NOT NULL DEFAULT 2,
  cess_percent REAL NOT NULL DEFAULT 1,
  currency TEXT NOT NULL DEFAULT 'INR',
  weight_unit TEXT NOT NULL DEFAULT 'kg',
  business_name TEXT NOT NULL DEFAULT 'Tamarind Mandi',
  business_address TEXT NOT NULL DEFAULT '',
  business_mobile TEXT NOT NULL DEFAULT '',
  paper_width_mm INTEGER NOT NULL DEFAULT 58,
  date_format TEXT NOT NULL DEFAULT 'dd/MM/yyyy',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS farmers (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  mobile TEXT,
  village TEXT,
  address TEXT,
  opening_balance REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  mobile TEXT,
  address TEXT,
  opening_balance REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS farmer_bag_entries (
  id TEXT PRIMARY KEY NOT NULL,
  business_date TEXT NOT NULL,
  serial_no INTEGER NOT NULL,
  farmer_id TEXT NOT NULL REFERENCES farmers(id),
  bag_count INTEGER NOT NULL,
  bhada REAL NOT NULL DEFAULT 0,
  total_gross REAL NOT NULL,
  total_suit REAL NOT NULL,
  total_net REAL NOT NULL,
  qr_id TEXT NOT NULL UNIQUE,
  qr_version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  sale_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(business_date, serial_no)
);

CREATE TABLE IF NOT EXISTS farmer_bag_weights (
  id TEXT PRIMARY KEY NOT NULL,
  entry_id TEXT NOT NULL REFERENCES farmer_bag_entries(id) ON DELETE CASCADE,
  bag_index INTEGER NOT NULL,
  weight_kg REAL NOT NULL,
  suit_kg REAL NOT NULL,
  net_kg REAL NOT NULL,
  UNIQUE(entry_id, bag_index)
);

CREATE TABLE IF NOT EXISTS sale_transactions (
  id TEXT PRIMARY KEY NOT NULL,
  business_date TEXT NOT NULL,
  bag_entry_id TEXT NOT NULL UNIQUE REFERENCES farmer_bag_entries(id),
  farmer_id TEXT NOT NULL REFERENCES farmers(id),
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  sold_rate_per_kg REAL NOT NULL,
  net_weight_kg REAL NOT NULL,
  bag_count INTEGER NOT NULL,
  bhada REAL NOT NULL,
  hamali REAL NOT NULL,
  stationery REAL NOT NULL,
  farmer_rate_per_kg REAL NOT NULL,
  farmer_gross REAL NOT NULL,
  farmer_net_payable REAL NOT NULL,
  sold_value REAL NOT NULL,
  commission REAL NOT NULL,
  cess REAL NOT NULL,
  vendor_total REAL NOT NULL,
  settings_snapshot_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS farmer_pattis (
  id TEXT PRIMARY KEY NOT NULL,
  sale_id TEXT NOT NULL UNIQUE REFERENCES sale_transactions(id),
  business_date TEXT NOT NULL,
  farmer_id TEXT NOT NULL REFERENCES farmers(id),
  net_payable REAL NOT NULL,
  paid_amount REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vendor_bills (
  id TEXT PRIMARY KEY NOT NULL,
  sale_id TEXT NOT NULL UNIQUE REFERENCES sale_transactions(id),
  business_date TEXT NOT NULL,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  total_receivable REAL NOT NULL,
  collected_amount REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS farmer_payments (
  id TEXT PRIMARY KEY NOT NULL,
  farmer_id TEXT NOT NULL REFERENCES farmers(id),
  business_date TEXT NOT NULL,
  amount REAL NOT NULL,
  method TEXT NOT NULL,
  reference TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(farmer_id, business_date, amount, method, created_at)
);

CREATE TABLE IF NOT EXISTS vendor_collections (
  id TEXT PRIMARY KEY NOT NULL,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  business_date TEXT NOT NULL,
  amount REAL NOT NULL,
  method TEXT NOT NULL,
  reference TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(vendor_id, business_date, amount, method, created_at)
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY NOT NULL,
  party_type TEXT NOT NULL,
  party_id TEXT NOT NULL,
  business_date TEXT NOT NULL,
  entry_type TEXT NOT NULL,
  debit REAL NOT NULL DEFAULT 0,
  credit REAL NOT NULL DEFAULT 0,
  reference_type TEXT,
  reference_id TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS printer_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  preferred_device_id TEXT,
  preferred_device_name TEXT,
  paper_width_mm INTEGER NOT NULL DEFAULT 58,
  auto_cut INTEGER NOT NULL DEFAULT 1,
  left_margin INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS print_history (
  id TEXT PRIMARY KEY NOT NULL,
  document_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  device_name TEXT,
  status TEXT NOT NULL,
  error_message TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  payload_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bag_entries_date ON farmer_bag_entries(business_date);
CREATE INDEX IF NOT EXISTS idx_bag_entries_status ON farmer_bag_entries(status);
CREATE INDEX IF NOT EXISTS idx_bag_entries_qr ON farmer_bag_entries(qr_id);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sale_transactions(business_date);
CREATE INDEX IF NOT EXISTS idx_farmers_name ON farmers(name);
CREATE INDEX IF NOT EXISTS idx_vendors_name ON vendors(name);
`;
