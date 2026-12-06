/**
 * Generator für eindeutig lösbare Kakuros.
 *
 * 1. Punktsymmetrisches Schwarz/Weiß-Muster erzeugen (alle Läufe 2–maxRun lang,
 *    weiße Felder zusammenhängend).
 * 2. Ziffern zufällig einsetzen (keine Wiederholung pro Lauf).
 * 3. Mit dem Solver auf Eindeutigkeit prüfen; bei Mehrdeutigkeit die Felder,
 *    in denen sich zwei Lösungen unterscheiden, neu befüllen und erneut prüfen.
 */
import { analyze, buildLayout, type Layout, type Puzzle } from './kakuro';
import { logicDomains, rateDifficulty, solve } from './solver';

export interface SizePreset {
  id: string;
  label: string;
  cols: number;
  rows: number;
  maxRun: number;
  density: number; // angestrebter Anteil schwarzer Felder im Innenbereich
}

export const SIZE_PRESETS: SizePreset[] = [
  { id: '6x6', label: 'Mini', cols: 6, rows: 6, maxRun: 4, density: 0.2 },
  { id: '8x8', label: 'Klein', cols: 8, rows: 8, maxRun: 6, density: 0.25 },
  { id: '10x10', label: 'Mittel', cols: 10, rows: 10, maxRun: 7, density: 0.27 },
  { id: '12x12', label: 'Groß', cols: 12, rows: 12, maxRun: 8, density: 0.28 },
  { id: '15x15', label: 'Riesig', cols: 15, rows: 15, maxRun: 9, density: 0.3 },
];

export function findPreset(id: string): SizePreset | undefined {
  return SIZE_PRESETS.find(p => p.id === id);
}

export type Rng = () => number;

/** Deterministischer Zufallsgenerator (mulberry32) */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---------------------------------------------------------------------------
// 1. Muster

/** Felder in komplett weißen 3×3-Blöcken (machen Eindeutigkeit schwer) */
function bigWhiteAreas(cols: number, rows: number, white: boolean[]): number[] {
  const out = new Set<number>();
  for (let r = 1; r + 2 < rows; r++) {
    for (let c = 1; c + 2 < cols; c++) {
      let all = true;
      for (let dr = 0; dr < 3 && all; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          if (!white[(r + dr) * cols + c + dc]) {
            all = false;
            break;
          }
        }
      }
      if (all) for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) out.add((r + dr) * cols + c + dc);
    }
  }
  return [...out];
}

function runLengthsOk(cols: number, rows: number, white: boolean[], maxRun: number, strict: boolean) {
  const layout = buildLayout(cols, rows, white);
  let tooLong = strict && bigWhiteAreas(cols, rows, white).length > 0;
  for (const run of layout.runs) {
    if (run.cells.length < 2) return { ok: false, tooLong };
    if (run.cells.length > 9) tooLong = true;
    if (strict && run.cells.length > maxRun) tooLong = true;
  }
  return { ok: true, tooLong, layout };
}

function connected(white: boolean[], cols: number): boolean {
  const start = white.indexOf(true);
  if (start < 0) return false;
  const seen = new Uint8Array(white.length);
  const stack = [start];
  seen[start] = 1;
  let count = 1;
  while (stack.length) {
    const i = stack.pop()!;
    const c = i % cols;
    const neighbours = [i - cols, i + cols, c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1];
    for (const n of neighbours) {
      if (n >= 0 && n < white.length && white[n] && !seen[n]) {
        seen[n] = 1;
        count++;
        stack.push(n);
      }
    }
  }
  return count === white.filter(Boolean).length;
}

export function generatePattern(preset: Pick<SizePreset, 'cols' | 'rows' | 'maxRun' | 'density'>, rng: Rng): boolean[] | null {
  const { cols, rows, maxRun, density } = preset;
  const mirror = (i: number) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    return (rows - r) * cols + (cols - c);
  };

  for (let attempt = 0; attempt < 200; attempt++) {
    const white = Array.from({ length: cols * rows }, (_, i) => i >= cols && i % cols !== 0);
    const inner = (cols - 1) * (rows - 1);
    let blocks = 0;
    const tried = new Set<number>();

    for (;;) {
      const check = runLengthsOk(cols, rows, white, maxRun, true);
      const done = !check.tooLong && blocks / inner >= density;
      if (done && connected(white, cols)) return white;

      // Kandidaten: bevorzugt Felder in zu langen Läufen
      let candidates: number[] = [];
      if (check.layout && check.tooLong) {
        for (const run of check.layout.runs) {
          if (run.cells.length > maxRun) candidates.push(...run.cells);
        }
        candidates.push(...bigWhiteAreas(cols, rows, white));
      }
      candidates = candidates.filter(i => !tried.has(i));
      if (candidates.length === 0) {
        candidates = white.flatMap((w, i) => (w && !tried.has(i) ? [i] : []));
      }
      if (candidates.length === 0) break;

      const i = candidates[Math.floor(rng() * candidates.length)];
      const j = mirror(i);
      tried.add(i);
      tried.add(j);
      white[i] = false;
      white[j] = false;
      if (runLengthsOk(cols, rows, white, maxRun, false).ok && connected(white, cols)) {
        blocks += i === j ? 1 : 2;
        tried.clear();
      } else {
        white[i] = true;
        white[j] = true;
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 2. Ziffern

/** Befüllt die angegebenen Felder (übrige bleiben) zufällig, ohne Wiederholungen pro Lauf. */
function fill(layout: Layout, digits: number[], targets: number[], rng: Rng, maxSteps = 20000): boolean {
  for (const t of targets) digits[t] = 0;
  let steps = 0;
  const order = targets.slice();
  const rec = (k: number): boolean => {
    if (k === order.length) return true;
    if (++steps > maxSteps) return false;
    const cell = order[k];
    const [h, v] = layout.cellRuns[cell];
    let used = 0;
    for (const c of layout.runs[h].cells) used |= 1 << digits[c];
    for (const c of layout.runs[v].cells) used |= 1 << digits[c];
    const options = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => !(used & (1 << d))), rng);
    for (const d of options) {
      digits[cell] = d;
      if (rec(k + 1)) return true;
    }
    digits[cell] = 0;
    return false;
  };
  return rec(0);
}

function toPuzzle(cols: number, rows: number, digits: number[]): Puzzle {
  return { cols, rows, cells: digits.join('') };
}

// ---------------------------------------------------------------------------
// 3. Eindeutigkeit

export interface GenerateOptions {
  cols: number;
  rows: number;
  maxRun?: number;
  density?: number;
  rng?: Rng;
  /** max. Anzahl Muster, bevor aufgegeben wird */
  maxPatterns?: number;
}

export interface GeneratedPuzzle extends Puzzle {
  difficulty: number;
}

/**
 * Versucht, ein Muster so mit Ziffern zu füllen, dass das Rätsel allein durch
 * Logik (ohne Raten) lösbar und damit eindeutig ist. Felder, die die Logik nicht
 * festlegen kann, werden samt Umgebung neu befüllt.
 */
function fillUnique(layout: Layout, rng: Rng): number[] | null {
  const { cols, rows } = layout;
  const whites = layout.white.flatMap((w, i) => (w ? [i] : []));
  const digits = new Array<number>(layout.white.length).fill(0);
  if (!fill(layout, digits, whites, rng)) return null;

  let best = Infinity;
  let stale = 0;
  for (let iter = 0; iter < 1000 && stale < 150; iter++) {
    const analyzed = analyze(toPuzzle(cols, rows, digits));
    const dom = logicDomains(analyzed);
    if (!dom) return null; // kann nicht passieren (es gibt ja eine Lösung)
    const open = whites.filter(i => dom[i] & (dom[i] - 1));
    if (open.length === 0) return digits;
    // Fast fertig: per Suche prüfen, ob die Lösung trotzdem eindeutig ist
    if (open.length <= 8 && solve(analyzed, { limit: 2, maxNodes: 2000 }).count === 1) return digits;

    if (open.length < best) {
      best = open.length;
      stale = 0;
    } else stale++;

    // Ein offenes Feld plus ein Teil seiner Läufe neu befüllen
    const targets = new Set<number>();
    const picks = Math.max(1, Math.round(open.length / 6));
    for (let k = 0; k < picks; k++) {
      const cell = open[Math.floor(rng() * open.length)];
      targets.add(cell);
      for (const r of layout.cellRuns[cell]) {
        const run = layout.runs[r].cells;
        targets.add(run[Math.floor(rng() * run.length)]);
      }
    }
    const before = digits.slice();
    if (!fill(layout, digits, shuffle([...targets], rng), rng)) {
      digits.splice(0, digits.length, ...before);
    }
  }
  return null;
}

export function generatePuzzle(opts: GenerateOptions): GeneratedPuzzle {
  const preset = SIZE_PRESETS.find(p => p.cols === opts.cols && p.rows === opts.rows);
  const cfg = {
    cols: opts.cols,
    rows: opts.rows,
    maxRun: opts.maxRun ?? preset?.maxRun ?? 9,
    density: opts.density ?? preset?.density ?? 0.3,
  };
  const rng = opts.rng ?? Math.random;
  const maxPatterns = opts.maxPatterns ?? 40;

  for (let p = 0; p < maxPatterns; p++) {
    const white = generatePattern(cfg, rng);
    if (!white) continue;
    const layout = buildLayout(cfg.cols, cfg.rows, white);
    for (let f = 0; f < 3; f++) {
      const digits = fillUnique(layout, rng);
      if (digits) {
        const puzzle = toPuzzle(cfg.cols, cfg.rows, digits);
        return { ...puzzle, difficulty: rateDifficulty(analyze(puzzle)) };
      }
    }
  }
  throw new Error('Kein eindeutiges Rätsel gefunden – bitte erneut versuchen.');
}
