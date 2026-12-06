/** Gemeinsame Typen für API (Worker) und Frontend. */

export interface User {
  id: number;
  name: string;
  email: string;
}

export type GameStatus = 'playing' | 'solved';

export interface PuzzleSummary {
  hash: string;
  cols: number;
  rows: number;
  difficulty: number;
  source: string;
  createdAt: number;
  status: GameStatus | null;
  elapsedMs: number | null;
}

export interface GameState {
  /** pro Feld eine Ziffer, '0' = leer */
  entries: string;
  /** pro Feld Bitmaske der Notizen (Bit d = Ziffer d) */
  notes: number[];
}

export interface SavedGame {
  state: GameState;
  elapsedMs: number;
  solvedAt: number | null;
  updatedAt: number;
}

export interface PuzzleDetail {
  hash: string;
  cols: number;
  rows: number;
  cells: string;
  difficulty: number;
  source: string;
  sourceRef: string | null;
  createdAt: number;
  creator: string | null;
  game: SavedGame | null;
}

export interface CreatePuzzleRequest {
  cols: number;
  rows: number;
  cells: string;
  difficulty: number;
}

export interface CreatePuzzleResponse {
  hash: string;
  created: boolean;
}

export interface SaveGameRequest {
  state: GameState;
  elapsedMs: number;
}

export interface SaveGameResponse {
  solved: boolean;
  solvedAt: number | null;
}

export interface Stats {
  total: number;
  solved: number;
  playing: number;
}
