/**
 * Lokale Ablage für nicht angemeldete Spieler: Rätsel und Spielstände im localStorage.
 */
import type { GameState, PuzzleDetail, SavedGame } from '../shared/api';
import type { GeneratedPuzzle } from '../shared/generator';

const P = 'kakuro:puzzle:';
const G = 'kakuro:game:';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveLocalPuzzle(hash: string, p: GeneratedPuzzle) {
  localStorage.setItem(P + hash, JSON.stringify({ ...p, createdAt: Date.now() }));
}

export function loadLocalPuzzle(hash: string): PuzzleDetail | null {
  const p = read<GeneratedPuzzle & { createdAt: number }>(P + hash);
  if (!p) return null;
  return {
    hash,
    cols: p.cols,
    rows: p.rows,
    cells: p.cells,
    difficulty: p.difficulty,
    source: 'local',
    sourceRef: null,
    createdAt: p.createdAt,
    creator: null,
    game: read<SavedGame>(G + hash),
  };
}

export function saveLocalGame(hash: string, state: GameState, elapsedMs: number, solved: boolean) {
  const prev = read<SavedGame>(G + hash);
  const game: SavedGame = {
    state,
    elapsedMs,
    solvedAt: prev?.solvedAt ?? (solved ? Date.now() : null),
    updatedAt: Date.now(),
  };
  localStorage.setItem(G + hash, JSON.stringify(game));
}

export function clearLocalGame(hash: string) {
  localStorage.removeItem(G + hash);
}

export interface LocalEntry {
  hash: string;
  cols: number;
  rows: number;
  difficulty: number;
  updatedAt: number;
  solved: boolean;
}

export function listLocalGames(): LocalEntry[] {
  const out: LocalEntry[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!;
    if (!key.startsWith(P)) continue;
    const hash = key.slice(P.length);
    const p = loadLocalPuzzle(hash);
    if (!p) continue;
    out.push({
      hash,
      cols: p.cols,
      rows: p.rows,
      difficulty: p.difficulty,
      updatedAt: p.game?.updatedAt ?? p.createdAt,
      solved: !!p.game?.solvedAt,
    });
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadLocalGame(hash: string): SavedGame | null {
  return read<SavedGame>(G + hash);
}
