import {
  calculateBagSuit,
  calculateBagNetWeight,
  calculateEntrySuitTotals,
  formatWeightSlipLine,
} from '../src/billing/suit';

describe('Suit engine (Math.ceil per bag)', () => {
  test('slab 1–20 → 1', () => {
    expect(calculateBagSuit(1)).toBe(1);
    expect(calculateBagSuit(20)).toBe(1);
  });

  test('slab >20–40 → 2', () => {
    expect(calculateBagSuit(20.01)).toBe(2);
    expect(calculateBagSuit(40)).toBe(2);
  });

  test('slab >40–60 → 3', () => {
    expect(calculateBagSuit(40.01)).toBe(3);
    expect(calculateBagSuit(42)).toBe(3);
    expect(calculateBagSuit(60)).toBe(3);
  });

  test('continues pattern for higher weights', () => {
    expect(calculateBagSuit(61)).toBe(4);
    expect(calculateBagSuit(100)).toBe(5);
  });

  test('mandatory: 20→1, 42→3; gross 62, Suit 4, net 58', () => {
    const totals = calculateEntrySuitTotals([20, 42]);
    expect(totals.bags[0]).toEqual({ weight: 20, suit: 1, net: 19 });
    expect(totals.bags[1]).toEqual({ weight: 42, suit: 3, net: 39 });
    expect(totals.totalGross).toBe(62);
    expect(totals.totalSuit).toBe(4);
    expect(totals.totalNet).toBe(58);
    expect(formatWeightSlipLine(totals)).toBe('20+42=62-4=58');
  });

  test('does NOT Suit on combined weight (would wrongly yield 4 for 62 alone → net 58, but per-bag is required)', () => {
    // Combined ceil(62/20)=4 would give net 58 by coincidence for this case,
    // but per-bag is mandatory — verify per-bag math is used.
    const perBag = calculateEntrySuitTotals([20, 42]);
    const combinedSuit = Math.ceil(62 / 20);
    expect(combinedSuit).toBe(4);
    expect(perBag.totalSuit).toBe(4);
    // Different case where combined vs per-bag diverges:
    // 21+21: per-bag = 2+2=4, combined ceil(42/20)=3
    const diverge = calculateEntrySuitTotals([21, 21]);
    expect(diverge.totalSuit).toBe(4);
    expect(Math.ceil(42 / 20)).toBe(3);
    expect(diverge.totalNet).toBe(38);
  });

  test('rejects invalid / Suit > weight', () => {
    expect(() => calculateBagSuit(0)).toThrow();
    expect(() => calculateBagSuit(-5)).toThrow();
    expect(() => calculateBagSuit(0.5)).toThrow(/cannot exceed/);
  });

  test('calculateBagNetWeight returns weight/suit/net', () => {
    expect(calculateBagNetWeight(42)).toEqual({
      weight: 42,
      suit: 3,
      net: 39,
    });
  });
});
