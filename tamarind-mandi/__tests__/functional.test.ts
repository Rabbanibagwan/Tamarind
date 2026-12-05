import { createTestDatabase } from '../src/db/memoryDatabase';
import { createFarmer } from '../src/db/repositories/farmersRepo';
import { createVendor } from '../src/db/repositories/vendorsRepo';
import {
  createBagEntry,
  getEntryByQrId,
  nextSerialNo,
} from '../src/db/repositories/bagEntriesRepo';
import {
  createSaleFromEntry,
  createSaleFromQr,
  getSaleByBagEntryId,
} from '../src/db/repositories/salesRepo';
import { getDashboardTotals } from '../src/db/repositories/dashboardRepo';
import {
  getBillingSettings,
  updateBillingSettings,
} from '../src/db/repositories/settingsRepo';
import { createFarmerPayment } from '../src/db/repositories/paymentsRepo';
import { buildDailyClosing } from '../src/services/reports';
import {
  encodeEscPosText,
  printDocument,
  setEscPosBridge,
  type EscPosBridge,
} from '../src/services/printer';
import { formatWeightSlipLine, calculateEntrySuitTotals } from '../src/billing/suit';

describe('Functional billing flows', () => {
  test('save bag entry, QR lookup, sale, duplicate protection, dashboard', async () => {
    const db = await createTestDatabase();
    const farmer = await createFarmer(db, {
      name: 'Ramesh',
      village: 'Koppal',
    });
    const vendor = await createVendor(db, { name: 'Vendor A' });
    const date = '2026-03-05';
    const serial = await nextSerialNo(db, date);
    expect(serial).toBe(1);

    const entry = await createBagEntry(db, {
      businessDate: date,
      serialNo: serial,
      farmerId: farmer.id,
      bagCount: 2,
      bhada: 30,
      weights: [20, 42],
    });

    expect(entry.totalGross).toBe(62);
    expect(entry.totalSuit).toBe(4);
    expect(entry.totalNet).toBe(58);
    expect(entry.qrId).toContain('TM|');
    expect(entry.status).toBe('pending');

    const slip = formatWeightSlipLine(calculateEntrySuitTotals([20, 42]));
    expect(slip).toBe('20+42=62-4=58');

    const byQr = await getEntryByQrId(db, entry.qrId);
    expect(byQr?.id).toBe(entry.id);

    const { sale, alreadyBilled } = await createSaleFromEntry(db, {
      bagEntryId: entry.id,
      vendorId: vendor.id,
      soldRatePerKg: 200,
      bhada: 30,
      businessDate: date,
    });
    expect(alreadyBilled).toBe(false);
    expect(sale.farmerNetPayable).toBe(10380);
    expect(sale.vendorTotal).toBe(11948);
    expect(JSON.parse(sale.settingsSnapshotJson).suitSlabKg).toBe(20);

    const dup = await createSaleFromEntry(db, {
      bagEntryId: entry.id,
      vendorId: vendor.id,
      soldRatePerKg: 200,
      businessDate: date,
    });
    expect(dup.alreadyBilled).toBe(true);
    expect(dup.sale.id).toBe(sale.id);

    const fromQr = await createSaleFromQr(db, entry.qrId, {
      vendorId: vendor.id,
      soldRatePerKg: 200,
      businessDate: date,
    });
    expect(fromQr.alreadyBilled).toBe(true);

    const dash = await getDashboardTotals(db, date);
    expect(dash.netPayableToFarmers).toBe(10380);
    expect(dash.totalSoldValue).toBe(11600);
    expect(dash.totalBhada).toBe(30);
    expect(dash.totalBags).toBe(2);

    const closing = await buildDailyClosing(db, date);
    expect(closing.farmerPayable).toBe(10380);
    expect(closing.vendorReceivable).toBe(11948);
    expect(closing.cess).toBe(116);

    await createFarmerPayment(db, {
      farmerId: farmer.id,
      businessDate: date,
      amount: 5000,
      method: 'cash',
    });
    const saleAgain = await getSaleByBagEntryId(db, entry.id);
    expect(saleAgain?.id).toBe(sale.id);

    // Duplicate serial rejected
    await expect(
      createBagEntry(db, {
        businessDate: date,
        serialNo: serial,
        farmerId: farmer.id,
        bagCount: 1,
        bhada: 0,
        weights: [20],
      })
    ).rejects.toThrow(/already exists/);

    db.close();
  });

  test('settings snapshot persists on sale even after settings change', async () => {
    const db = await createTestDatabase();
    const farmer = await createFarmer(db, { name: 'Sita' });
    const vendor = await createVendor(db, { name: 'Buyer' });
    const entry = await createBagEntry(db, {
      businessDate: '2026-03-05',
      serialNo: 1,
      farmerId: farmer.id,
      bagCount: 1,
      bhada: 0,
      weights: [40],
    });
    const before = await getBillingSettings(db);
    const { sale } = await createSaleFromEntry(db, {
      bagEntryId: entry.id,
      vendorId: vendor.id,
      soldRatePerKg: 100,
      businessDate: '2026-03-05',
    });
    await updateBillingSettings(db, {
      ...before,
      farmerRateDeductionPercent: 15,
      hamaliPerBag: 99,
    });
    const snap = JSON.parse(sale.settingsSnapshotJson);
    expect(snap.farmerRateDeductionPercent).toBe(10);
    expect(snap.hamaliPerBag).toBe(10);
    db.close();
  });

  test('printer failure does not create transactions; retry safe', async () => {
    const db = await createTestDatabase();
    const failingBridge: EscPosBridge = {
      isAvailable: () => true,
      listPairedDevices: async () => [],
      connect: async () => {},
      disconnect: async () => {},
      printRaw: async () => {
        throw new Error('printer offline');
      },
      getConnectionStatus: async () => 'disconnected',
    };
    setEscPosBridge(failingBridge);
    const result = await printDocument(db, {
      documentType: 'test',
      referenceId: 'ref1',
      lines: ['TEST'],
    });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/printer offline/);
    const sales = await db.all('SELECT * FROM sale_transactions');
    expect(sales.length).toBe(0);
    // Retry still no sale created
    await printDocument(db, {
      documentType: 'test',
      referenceId: 'ref1',
      lines: ['TEST'],
    });
    expect((await db.all('SELECT * FROM sale_transactions')).length).toBe(0);
    db.close();
  });

  test('ESC/POS encoder produces init + cut bytes', () => {
    const bytes = encodeEscPosText(['HELLO'], { bold: true, large: true });
    expect(bytes[0]).toBe(0x1b);
    expect(bytes[1]).toBe(0x40);
    expect(Array.from(bytes).includes(0x56)).toBe(true); // cut
  });
});
