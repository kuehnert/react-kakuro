/**
 * Kakuro-Solver: Constraint-Propagation über Kombinations-Masken + Backtracking.
 * Zählt Lösungen bis zu einem Limit (für den Eindeutigkeitstest) und bewertet
 * die Schwierigkeit.
 */
import { ALL_DIGITS, combosFor, popcount } from './combos';
import type { Layout } from './kakuro';

interface SRun {
  cells: number[];
  combos: number[];
}

const isSingle = (d: number) => d !== 0 && (d & (d - 1)) === 0;
const bitToDigit = (b: number) => 31 - Math.clz32(b);

export interface SolveResult {
  /** Anzahl gefundener Lösungen (höchstens `limit`) */
  count: number;
  /** erste gefundene Lösung als Ziffer pro Feld (0 für schwarze Felder) */
  solution?: number[];
  /** zweite Lösung, falls vorhanden (für den Generator) */
  second?: number[];
  /** Anzahl Verzweigungen (Raten) bei der Suche */
  nodes: number;
  /** Suche wegen `maxNodes` abgebrochen */
  aborted: boolean;
}

export interface SolveOptions {
  limit?: number;
  maxNodes?: number;
  /** nur einfache Logik (Kombinationen + Ausschluss), ohne Raten */
  simple?: boolean;
  noSearch?: boolean;
}

class Solver {
  runs: SRun[];
  cellRuns: [number, number][];
  whites: number[];
  simple: boolean;

  constructor(layout: Layout, simple: boolean) {
    this.simple = simple;
    this.runs = layout.runs.map(r => ({ cells: r.cells, combos: combosFor(r.cells.length, r.sum) }));
    this.cellRuns = layout.cellRuns;
    this.whites = [];
    layout.white.forEach((w, i) => w && this.whites.push(i));
  }

  initialDomains(): Uint16Array {
    const dom = new Uint16Array(this.cellRuns.length);
    for (const i of this.whites) dom[i] = ALL_DIGITS;
    return dom;
  }

  /** Propagiert bis zum Fixpunkt. false = Widerspruch. */
  propagate(dom: Uint16Array, start: number[]): boolean {
    const runs = this.runs;
    const queue = start.slice();
    const inQueue = new Uint8Array(runs.length);
    for (const r of queue) inQueue[r] = 1;
    const push = (r: number) => {
      if (r >= 0 && !inQueue[r]) {
        inQueue[r] = 1;
        queue.push(r);
      }
    };

    while (queue.length) {
      const r = queue.pop()!;
      inQueue[r] = 0;
      const { cells, combos } = runs[r];

      let fixed = 0;
      let union = 0;
      for (const c of cells) {
        const d = dom[c];
        union |= d;
        if (isSingle(d)) {
          if (fixed & d) return false;
          fixed |= d;
        }
      }

      let allowed = 0;
      let required = ALL_DIGITS;
      for (const combo of combos) {
        if (fixed & ~combo) continue;
        if (!this.simple) {
          if ((union & combo) !== combo) continue;
          let ok = true;
          for (const c of cells) {
            if (!(dom[c] & combo)) {
              ok = false;
              break;
            }
          }
          if (!ok) continue;
        }
        allowed |= combo;
        required &= combo;
      }
      if (!allowed) return false;

      let changed = false;
      for (const c of cells) {
        const d = dom[c];
        let nd = d & allowed;
        if (!isSingle(d)) nd &= ~fixed;
        if (nd !== d) {
          if (!nd) return false;
          dom[c] = nd;
          changed = true;
          const [a, b] = this.cellRuns[c];
          push(a === r ? b : a);
        }
      }

      if (!this.simple) {
        // Versteckte Einer: Ziffer, die in jeder Kombination vorkommt, passt nur in ein Feld
        let req = required;
        while (req) {
          const bit = req & -req;
          req &= req - 1;
          let where = -1;
          let n = 0;
          for (const c of cells) {
            if (dom[c] & bit) {
              where = c;
              n++;
              if (n > 1) break;
            }
          }
          if (n === 0) return false;
          if (n === 1 && dom[where] !== bit) {
            dom[where] = bit;
            changed = true;
            const [a, b] = this.cellRuns[where];
            push(a === r ? b : a);
          }
        }
      }

      if (changed) push(r);
    }
    return true;
  }
}

export function solve(layout: Layout, opts: SolveOptions = {}): SolveResult {
  const limit = opts.limit ?? 2;
  const maxNodes = opts.maxNodes ?? 200_000;
  const solver = new Solver(layout, !!opts.simple);
  const result: SolveResult = { count: 0, nodes: 0, aborted: false };

  const dom = solver.initialDomains();
  if (!solver.propagate(dom, solver.runs.map((_, i) => i))) return result;

  const record = (d: Uint16Array) => {
    const sol = Array.from(d, v => (v ? bitToDigit(v) : 0));
    if (result.count === 0) result.solution = sol;
    else if (result.count === 1) result.second = sol;
    result.count++;
  };

  const search = (d: Uint16Array) => {
    if (result.count >= limit || result.aborted) return;
    // Feld mit den wenigsten Kandidaten wählen
    let best = -1;
    let bestN = 10;
    for (const i of solver.whites) {
      const v = d[i];
      if (!isSingle(v)) {
        const n = popcount(v);
        if (n < bestN) {
          bestN = n;
          best = i;
          if (n === 2) break;
        }
      }
    }
    if (best < 0) {
      record(d);
      return;
    }
    if (opts.noSearch) return;
    if (++result.nodes > maxNodes) {
      result.aborted = true;
      return;
    }
    let cand = d[best];
    while (cand) {
      const bit = cand & -cand;
      cand &= cand - 1;
      const next = d.slice();
      next[best] = bit;
      if (solver.propagate(next, solver.cellRuns[best].slice())) search(next);
      if (result.count >= limit || result.aborted) return;
    }
  };

  search(dom);
  return result;
}

/**
 * Schwierigkeit 1–4:
 * 1 = mit einfacher Logik lösbar, 2 = mit erweiterter Logik,
 * 3 = wenig Raten nötig, 4 = viel Raten nötig.
 */
export function rateDifficulty(layout: Layout): number {
  if (solve(layout, { simple: true, noSearch: true }).count === 1) return 1;
  const full = solve(layout, { limit: 1 });
  if (full.nodes === 0) return 2;
  if (full.nodes <= 4) return 3;
  return 4;
}

/** Nur Logik (ohne Raten): Kandidaten pro Feld nach der Propagation, null bei Widerspruch. */
export function logicDomains(layout: Layout, simple = false): Uint16Array | null {
  const solver = new Solver(layout, simple);
  const dom = solver.initialDomains();
  return solver.propagate(dom, solver.runs.map((_, i) => i)) ? dom : null;
}
