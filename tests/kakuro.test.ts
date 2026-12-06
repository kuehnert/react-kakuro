import { describe, expect, it } from 'vitest';
import { combosFor } from '../shared/combos';
import { generatePuzzle, SIZE_PRESETS, seededRng } from '../shared/generator';
import { analyze, puzzleHash, validatePuzzle, type Puzzle } from '../shared/kakuro';
import { solve } from '../shared/solver';

const SMALL: Puzzle = { cols: 4, rows: 4, cells: '0000' + '0120' + '0310' + '0000' };

describe('combos', () => {
  it('kennt die eindeutigen Kombinationen', () => {
    expect(combosFor(2, 3)).toEqual([0b110]); // 1+2
    expect(combosFor(2, 17)).toEqual([(1 << 8) | (1 << 9)]);
    expect(combosFor(9, 45)).toHaveLength(1);
    expect(combosFor(2, 2)).toHaveLength(0);
  });
});

describe('validatePuzzle', () => {
  it('prüft die Struktur', () => {
    expect(validatePuzzle(SMALL)).toBeNull();
    expect(validatePuzzle({ cols: 4, rows: 4, cells: '0000' + '0120' + '0130' + '0000' })).toBe('Doppelte Ziffer in einem Lauf');
    expect(validatePuzzle({ cols: 4, rows: 4, cells: '0000' + '0120' + '0000' + '0000' })).toBe('Lauf mit nur einem Feld');
    expect(validatePuzzle({ cols: 4, rows: 4, cells: '1200' + '0000' + '0000' + '0000' })).toBe('Weißes Feld ohne Hinweisfeld am Rand');
    expect(validatePuzzle({ cols: 4, rows: 4, cells: '000' })).toMatch(/Anzahl/);
  });
});

describe('puzzleHash', () => {
  it('ist stabil und hängt von Größe und Inhalt ab', async () => {
    const a = await puzzleHash(SMALL);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await puzzleHash({ ...SMALL })).toBe(a);
    expect(await puzzleHash({ cols: 2, rows: 8, cells: SMALL.cells })).not.toBe(a);
  });
});

describe('solver', () => {
  it('erkennt mehrdeutige Rätsel', () => {
    // 2x2-Block mit 1/2 – 2/1 ist austauschbar → 2 Lösungen? Summen 3/3/3/3 hätten 12/21 und 21/12.
    const res = solve(analyze({ cols: 3, rows: 3, cells: '000' + '012' + '021' }));
    expect(res.count).toBe(2);
  });
});

describe('generator', () => {
  for (const preset of SIZE_PRESETS.slice(0, 4)) {
    it(`erzeugt eindeutige ${preset.id}-Rätsel`, () => {
      for (let seed = 1; seed <= 3; seed++) {
        const p = generatePuzzle({ cols: preset.cols, rows: preset.rows, rng: seededRng(seed) });
        expect(validatePuzzle(p)).toBeNull();
        const res = solve(analyze(p));
        expect(res.count).toBe(1);
        expect(res.solution!.join('')).toBe(p.cells);
        expect(p.difficulty).toBeGreaterThanOrEqual(1);
      }
    }, 60_000);
  }

  it('ist mit gleichem Seed reproduzierbar', () => {
    const a = generatePuzzle({ cols: 8, rows: 8, rng: seededRng(42) });
    const b = generatePuzzle({ cols: 8, rows: 8, rng: seededRng(42) });
    expect(a.cells).toBe(b.cells);
  });
});
