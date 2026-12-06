/**
 * Kern-Datenmodell eines Kakuro.
 *
 * Ein Rätsel wird kompakt als Zeichenkette gespeichert: pro Feld (zeilenweise)
 * ein Zeichen, '0' = schwarzes Feld / Hinweisfeld, '1'–'9' = Lösungsziffer eines
 * weißen Feldes. Die Hinweissummen ergeben sich daraus und werden nicht gespeichert.
 */

export interface Puzzle {
  cols: number;
  rows: number;
  cells: string;
}

export type Direction = 0 | 1; // 0 = waagerecht, 1 = senkrecht

export interface Run {
  id: number;
  dir: Direction;
  /** Index des Hinweisfeldes links bzw. oberhalb des Laufs */
  clue: number;
  cells: number[];
  sum: number;
}

export interface Clue {
  across?: number; // Summe nach rechts
  down?: number; // Summe nach unten
  acrossRun?: number;
  downRun?: number;
}

export interface Layout {
  cols: number;
  rows: number;
  white: boolean[];
  runs: Run[];
  /** pro Feld: [waagerechter Lauf, senkrechter Lauf], -1 bei schwarzen Feldern */
  cellRuns: [number, number][];
  clues: Map<number, Clue>;
}

export const MIN_SIZE = 4;
export const MAX_SIZE = 30;

/** Läufe aus einem Weiß/Schwarz-Muster bestimmen (ohne Summen). */
export function buildLayout(cols: number, rows: number, white: boolean[]): Layout {
  const runs: Run[] = [];
  const cellRuns: [number, number][] = white.map(() => [-1, -1]);
  const clues = new Map<number, Clue>();

  const addRun = (dir: Direction, clue: number, cells: number[]) => {
    const id = runs.length;
    runs.push({ id, dir, clue, cells, sum: 0 });
    for (const c of cells) cellRuns[c][dir] = id;
    const entry = clues.get(clue) ?? {};
    if (dir === 0) entry.acrossRun = id;
    else entry.downRun = id;
    clues.set(clue, entry);
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!white[i]) continue;
      if (c === 0 || !white[i - 1]) {
        const cells: number[] = [];
        for (let k = c; k < cols && white[r * cols + k]; k++) cells.push(r * cols + k);
        addRun(0, c === 0 ? -1 : i - 1, cells);
      }
      if (r === 0 || !white[i - cols]) {
        const cells: number[] = [];
        for (let k = r; k < rows && white[k * cols + c]; k++) cells.push(k * cols + c);
        addRun(1, r === 0 ? -1 : i - cols, cells);
      }
    }
  }

  return { cols, rows, white, runs, cellRuns, clues };
}

/** Layout inkl. Summen aus einem gelösten Rätsel. */
export function analyze(p: Puzzle): Layout {
  const white = Array.from(p.cells, ch => ch !== '0');
  const layout = buildLayout(p.cols, p.rows, white);
  for (const run of layout.runs) {
    run.sum = run.cells.reduce((s, i) => s + Number(p.cells[i]), 0);
    const clue = layout.clues.get(run.clue);
    if (clue) {
      if (run.dir === 0) clue.across = run.sum;
      else clue.down = run.sum;
    }
  }
  return layout;
}

/**
 * Prüft die Struktur eines Rätsels. Gibt `null` zurück, wenn es gültig ist,
 * sonst eine Fehlermeldung. (Die Eindeutigkeit der Lösung prüft der Solver.)
 */
export function validatePuzzle(p: Puzzle): string | null {
  if (!Number.isInteger(p.cols) || !Number.isInteger(p.rows)) return 'Ungültige Größe';
  if (p.cols < MIN_SIZE || p.rows < MIN_SIZE || p.cols > MAX_SIZE || p.rows > MAX_SIZE) {
    return `Größe muss zwischen ${MIN_SIZE} und ${MAX_SIZE} liegen`;
  }
  if (typeof p.cells !== 'string' || p.cells.length !== p.cols * p.rows) {
    return 'Anzahl der Felder passt nicht zur Größe';
  }
  if (!/^[0-9]+$/.test(p.cells)) return 'Ungültige Zeichen';

  const layout = analyze(p);
  if (layout.runs.length === 0) return 'Keine weißen Felder';
  for (const run of layout.runs) {
    if (run.clue < 0) return 'Weißes Feld ohne Hinweisfeld am Rand';
    if (run.cells.length < 2) return 'Lauf mit nur einem Feld';
    if (run.cells.length > 9) return 'Lauf mit mehr als 9 Feldern';
    const digits = new Set(run.cells.map(i => p.cells[i]));
    if (digits.size !== run.cells.length) return 'Doppelte Ziffer in einem Lauf';
  }
  return null;
}

export function puzzleKey(p: Puzzle): string {
  return `${p.cols}x${p.rows}:${p.cells}`;
}

/** Eindeutiger Hashwert eines Rätsels (SHA-256, hex). */
export async function puzzleHash(p: Puzzle): Promise<string> {
  const data = new TextEncoder().encode(puzzleKey(p));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

export function shortHash(hash: string): string {
  return hash.slice(0, 8);
}

export const DIFFICULTY_LABELS = ['', 'Leicht', 'Mittel', 'Schwer', 'Sehr schwer'] as const;
