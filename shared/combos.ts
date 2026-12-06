/**
 * Ziffernkombinationen: Bitmasken mit Bit d (1..9) für Ziffer d.
 */

export const ALL_DIGITS = 0b1111111110;

export function popcount(m: number): number {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
}

export function maskToDigits(m: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (m & (1 << d)) out.push(d);
  return out;
}

export function digitsToMask(ds: Iterable<number>): number {
  let m = 0;
  for (const d of ds) m |= 1 << d;
  return m;
}

/** COMBOS[länge][summe] = Liste von Masken */
export const COMBOS: number[][][] = (() => {
  const table: number[][][] = Array.from({ length: 10 }, () => Array.from({ length: 46 }, () => []));
  for (let m = 2; m <= ALL_DIGITS; m += 2) {
    let sum = 0;
    let len = 0;
    for (let d = 1; d <= 9; d++) {
      if (m & (1 << d)) {
        sum += d;
        len++;
      }
    }
    table[len][sum].push(m);
  }
  return table;
})();

export function combosFor(len: number, sum: number): number[] {
  return COMBOS[len]?.[sum] ?? [];
}
