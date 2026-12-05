import { calculateFarmerPatti } from '../src/billing/farmerPatti';
import { calculateVendorBill } from '../src/billing/vendorBill';
import { calculateEntrySuitTotals } from '../src/billing/suit';
import { roundMoney, percentOf } from '../src/billing/money';

describe('Farmer Patti billing', () => {
  test('mandatory: 58×180=10440; −20−30−10 → 10380', () => {
    const result = calculateFarmerPatti({
      netWeightKg: 58,
      soldRatePerKg: 200,
      bagCount: 2,
      bhada: 30,
    });
    expect(result.farmerRatePerKg).toBe(180);
    expect(result.grossValue).toBe(10440);
    expect(result.hamali).toBe(20);
    expect(result.bhada).toBe(30);
    expect(result.stationery).toBe(10);
    expect(result.netPayable).toBe(10380);
  });

  test('farmer rate = sold × 0.90 by default', () => {
    const result = calculateFarmerPatti({
      netWeightKg: 100,
      soldRatePerKg: 100,
      bagCount: 1,
      bhada: 0,
    });
    expect(result.farmerRatePerKg).toBe(90);
  });
});

describe('Vendor Bill billing', () => {
  test('mandatory: 11600 + 232 + 116 = 11948 at sold rate 200', () => {
    const result = calculateVendorBill({
      netWeightKg: 58,
      soldRatePerKg: 200,
    });
    expect(result.soldValue).toBe(11600);
    expect(result.commission).toBe(232);
    expect(result.cess).toBe(116);
    expect(result.totalReceivable).toBe(11948);
  });

  test('cess is independent of commission (not on sold+commission)', () => {
    const sold = 11600;
    expect(percentOf(sold, 1)).toBe(116);
    expect(percentOf(sold + 232, 1)).not.toBe(116);
  });
});

describe('End-to-end 20+42 sale scenario', () => {
  test('Suit → Patti → Vendor at rate 200 / bhada 30', () => {
    const suit = calculateEntrySuitTotals([20, 42]);
    expect(suit.totalNet).toBe(58);

    const patti = calculateFarmerPatti({
      netWeightKg: suit.totalNet,
      soldRatePerKg: 200,
      bagCount: 2,
      bhada: 30,
    });
    expect(patti.netPayable).toBe(10380);

    const vendor = calculateVendorBill({
      netWeightKg: suit.totalNet,
      soldRatePerKg: 200,
    });
    expect(vendor.totalReceivable).toBe(11948);
  });
});

describe('money helpers', () => {
  test('roundMoney to 2dp', () => {
    expect(roundMoney(10.006)).toBe(10.01);
    expect(roundMoney(10.004)).toBe(10);
    expect(roundMoney(11948)).toBe(11948);
  });
});
