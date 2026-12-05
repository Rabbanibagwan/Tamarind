export type PartyStatus = 'active' | 'inactive';
export type BagEntryStatus = 'pending' | 'billed' | 'cancelled';
export type PaymentMethod = 'cash' | 'upi' | 'bank' | 'other';
export type LedgerType =
  | 'farmer_payable'
  | 'vendor_receivable'
  | 'farmer_payment'
  | 'vendor_collection'
  | 'opening_balance'
  | 'adjustment';

export interface Farmer {
  id: string;
  name: string;
  mobile: string | null;
  village: string | null;
  address: string | null;
  openingBalance: number;
  status: PartyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Vendor {
  id: string;
  name: string;
  mobile: string | null;
  address: string | null;
  openingBalance: number;
  status: PartyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FarmerBagWeight {
  id: string;
  entryId: string;
  bagIndex: number;
  weightKg: number;
  suitKg: number;
  netKg: number;
}

export interface FarmerBagEntry {
  id: string;
  businessDate: string;
  serialNo: number;
  farmerId: string;
  bagCount: number;
  bhada: number;
  totalGross: number;
  totalSuit: number;
  totalNet: number;
  qrId: string;
  qrVersion: number;
  status: BagEntryStatus;
  saleId: string | null;
  createdAt: string;
  updatedAt: string;
  weights?: FarmerBagWeight[];
  farmerName?: string;
}

export interface SaleTransaction {
  id: string;
  businessDate: string;
  bagEntryId: string;
  farmerId: string;
  vendorId: string;
  soldRatePerKg: number;
  netWeightKg: number;
  bagCount: number;
  bhada: number;
  hamali: number;
  stationery: number;
  farmerRatePerKg: number;
  farmerGross: number;
  farmerNetPayable: number;
  soldValue: number;
  commission: number;
  cess: number;
  vendorTotal: number;
  settingsSnapshotJson: string;
  createdAt: string;
}

export interface FarmerPatti {
  id: string;
  saleId: string;
  businessDate: string;
  farmerId: string;
  netPayable: number;
  paidAmount: number;
  createdAt: string;
}

export interface VendorBill {
  id: string;
  saleId: string;
  businessDate: string;
  vendorId: string;
  totalReceivable: number;
  collectedAmount: number;
  createdAt: string;
}

export interface FarmerPayment {
  id: string;
  farmerId: string;
  businessDate: string;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  notes: string | null;
  createdAt: string;
}

export interface VendorCollection {
  id: string;
  vendorId: string;
  businessDate: string;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  notes: string | null;
  createdAt: string;
}

export interface DashboardTotals {
  netPayableToFarmers: number;
  totalSoldValue: number;
  totalBhada: number;
  totalBags: number;
}
