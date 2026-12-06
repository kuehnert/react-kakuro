import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { GameState } from '../../shared/api';
import { combosFor } from '../../shared/combos';
import { analyze, type Layout, type Puzzle, type Run } from '../../shared/kakuro';

interface Snapshot {
  entries: number[];
  notes: number[];
}

interface State extends Snapshot {
  selected: number;
  notesMode: boolean;
  showErrors: boolean;
  history: Snapshot[];
}

type Action =
  | { type: 'select'; cell: number }
  | { type: 'move'; dr: number; dc: number }
  | { type: 'digit'; digit: number; note?: boolean }
  | { type: 'erase' }
  | { type: 'notesMode' }
  | { type: 'showErrors' }
  | { type: 'undo' }
  | { type: 'reveal' }
  | { type: 'autoNotes' }
  | { type: 'reset' };

const MAX_HISTORY = 300;

/** Kombinationen eines Laufs, die mit den eingetragenen Ziffern verträglich sind */
export function compatibleCombos(run: Run, entries: number[]) {
  let used = 0;
  for (const c of run.cells) if (entries[c]) used |= 1 << entries[c];
  return combosFor(run.cells.length, run.sum).map(mask => ({ mask, ok: (used & ~mask) === 0 }));
}

function candidates(layout: Layout, entries: number[], cell: number): number {
  let mask = 0b1111111110;
  for (const r of layout.cellRuns[cell]) {
    const run = layout.runs[r];
    let union = 0;
    for (const { mask: m, ok } of compatibleCombos(run, entries)) if (ok) union |= m;
    let used = 0;
    for (const c of run.cells) if (c !== cell && entries[c]) used |= 1 << entries[c];
    mask &= union & ~used;
  }
  return mask;
}

function makeReducer(layout: Layout, solution: number[]) {
  const { cols, rows, white } = layout;

  const commit = (s: State, next: Snapshot): State => ({
    ...s,
    ...next,
    history: [...s.history.slice(-MAX_HISTORY), { entries: s.entries, notes: s.notes }],
  });

  return (s: State, a: Action): State => {
    switch (a.type) {
      case 'select':
        return white[a.cell] ? { ...s, selected: a.cell } : s;
      case 'move': {
        let r = Math.floor(s.selected / cols);
        let c = s.selected % cols;
        for (;;) {
          r += a.dr;
          c += a.dc;
          if (r < 0 || c < 0 || r >= rows || c >= cols) return s;
          if (white[r * cols + c]) return { ...s, selected: r * cols + c };
        }
      }
      case 'digit': {
        const i = s.selected;
        if (i < 0) return s;
        if (a.note ?? s.notesMode) {
          if (s.entries[i]) return s;
          const notes = s.notes.slice();
          notes[i] ^= 1 << a.digit;
          return commit(s, { entries: s.entries, notes });
        }
        const entries = s.entries.slice();
        entries[i] = entries[i] === a.digit ? 0 : a.digit;
        // Notizen dieser Ziffer in den Läufen des Feldes entfernen
        const notes = s.notes.slice();
        if (entries[i]) {
          for (const r of layout.cellRuns[i]) for (const c of layout.runs[r].cells) notes[c] &= ~(1 << a.digit);
        }
        return commit(s, { entries, notes });
      }
      case 'erase': {
        const i = s.selected;
        if (i < 0 || (!s.entries[i] && !s.notes[i])) return s;
        const entries = s.entries.slice();
        const notes = s.notes.slice();
        if (entries[i]) entries[i] = 0;
        else notes[i] = 0;
        return commit(s, { entries, notes });
      }
      case 'notesMode':
        return { ...s, notesMode: !s.notesMode };
      case 'showErrors':
        return { ...s, showErrors: !s.showErrors };
      case 'undo': {
        const prev = s.history.at(-1);
        return prev ? { ...s, ...prev, history: s.history.slice(0, -1) } : s;
      }
      case 'reveal': {
        const i = s.selected;
        if (i < 0 || s.entries[i] === solution[i]) return s;
        const entries = s.entries.slice();
        entries[i] = solution[i];
        return commit(s, { entries, notes: s.notes });
      }
      case 'autoNotes': {
        const notes = s.notes.map((n, i) => (white[i] && !s.entries[i] ? candidates(layout, s.entries, i) : n));
        return commit(s, { entries: s.entries, notes });
      }
      case 'reset':
        return commit(s, { entries: s.entries.map(() => 0), notes: s.notes.map(() => 0) });
    }
  };
}

export interface UseGameOptions {
  puzzle: Puzzle;
  initial?: GameState | null;
  initialElapsed?: number;
  alreadySolved?: boolean;
}

export function useGame({ puzzle, initial, initialElapsed = 0, alreadySolved = false }: UseGameOptions) {
  const layout = useMemo(() => analyze(puzzle), [puzzle]);
  const solution = useMemo(() => Array.from(puzzle.cells, Number), [puzzle]);
  const reducer = useMemo(() => makeReducer(layout, solution), [layout, solution]);

  const [state, dispatch] = useReducer(reducer, null, (): State => {
    const n = puzzle.cells.length;
    const valid = initial && initial.entries.length === n && initial.notes.length === n;
    return {
      entries: valid ? Array.from(initial.entries, Number) : new Array(n).fill(0),
      notes: valid ? initial.notes.slice() : new Array(n).fill(0),
      selected: layout.white.indexOf(true),
      notesMode: false,
      showErrors: false,
      history: [],
    };
  });

  const solved = useMemo(() => state.entries.every((d, i) => d === solution[i]), [state.entries, solution]);

  // Konflikte: doppelte Ziffern in einem Lauf, falsche Summen vollständiger Läufe
  const { conflicts, badRuns } = useMemo(() => {
    const conflicts = new Set<number>();
    const badRuns = new Set<number>();
    for (const run of layout.runs) {
      const seen = new Map<number, number>();
      let sum = 0;
      let full = true;
      for (const c of run.cells) {
        const d = state.entries[c];
        if (!d) {
          full = false;
          continue;
        }
        sum += d;
        if (seen.has(d)) {
          conflicts.add(c);
          conflicts.add(seen.get(d)!);
        } else seen.set(d, c);
      }
      if ((full && sum !== run.sum) || sum > run.sum) badRuns.add(run.id);
    }
    return { conflicts, badRuns };
  }, [layout, state.entries]);

  // Stoppuhr
  const [elapsed, setElapsed] = useState(initialElapsed);
  const stopped = solved || alreadySolved;
  useEffect(() => {
    if (stopped) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === 'visible') setElapsed(e => e + (now - last));
      last = now;
    }, 1000);
    return () => clearInterval(id);
  }, [stopped]);

  const elapsedRef = useRef(elapsed);
  elapsedRef.current = elapsed;

  const gameState = useMemo<GameState>(
    () => ({ entries: state.entries.join(''), notes: state.notes }),
    [state.entries, state.notes],
  );

  const act = useCallback((a: Action) => dispatch(a), []);

  return {
    layout,
    solution,
    state,
    dispatch: act,
    solved,
    conflicts,
    badRuns,
    elapsed,
    elapsedRef,
    gameState,
  };
}

export type Game = ReturnType<typeof useGame>;

export function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return `${h ? h + ':' : ''}${mm}:${String(s).padStart(2, '0')}`;
}
