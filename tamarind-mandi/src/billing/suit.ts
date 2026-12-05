/**
 * Tamarind Mandi Suit engine — CONFIRMED Math.ceil per bag.
 * Individual bag Suit = Math.ceil(individualBagWeight / suitSlabKg)
 * Default suitSlabKg = 20 → 1 Suit unit per 20 kg slab (ceil).
 * Do NOT Suit on combined weight.
 */

export const DEFAULT_SUIT_SLAB_KG = 20;

export function calculateBagSuit(
  bagWeightKg: number,
  suitSlabKg: number = DEFAULT_SUIT_SLAB_KG
): number {
  if (!Number.isFinite(bagWeightKg) || bagWeightKg <= 0) {
    throw new Error('Bag weight must be a positive finite number');
  }
  if (!Number.isFinite(suitSlabKg) || suitSlabKg <= 0) {
    throw new Error('Suit slab must be a positive finite number');
  }
  const suit = Math.ceil(bagWeightKg / suitSlabKg);
  if (suit > bagWeightKg) {
    throw new Error(
      `Suit (${suit}) cannot exceed bag weight (${bagWeightKg})`
    );
  }
  return suit;
}

export function calculateBagNetWeight(
  bagWeightKg: number,
  suitSlabKg: number = DEFAULT_SUIT_SLAB_KG
): { weight: number; suit: number; net: number } {
  const suit = calculateBagSuit(bagWeightKg, suitSlabKg);
  const net = bagWeightKg - suit;
  if (net < 0) {
    throw new Error('Net weight cannot be negative');
  }
  return { weight: bagWeightKg, suit, net };
}

export interface BagWeightLine {
  weight: number;
  suit: number;
  net: number;
}

export interface SuitTotals {
  bags: BagWeightLine[];
  totalGross: number;
  totalSuit: number;
  totalNet: number;
}

export function calculateEntrySuitTotals(
  weights: number[],
  suitSlabKg: number = DEFAULT_SUIT_SLAB_KG
): SuitTotals {
  if (!weights.length) {
    throw new Error('At least one bag weight is required');
  }
  const bags = weights.map((w) => calculateBagNetWeight(w, suitSlabKg));
  const totalGross = bags.reduce((s, b) => s + b.weight, 0);
  const totalSuit = bags.reduce((s, b) => s + b.suit, 0);
  const totalNet = bags.reduce((s, b) => s + b.net, 0);
  return { bags, totalGross, totalSuit, totalNet };
}

/** Format weight line like "20+42=62-4=58" */
export function formatWeightSlipLine(totals: SuitTotals): string {
  const parts = totals.bags.map((b) => String(b.weight)).join('+');
  return `${parts}=${totals.totalGross}-${totals.totalSuit}=${totals.totalNet}`;
}
