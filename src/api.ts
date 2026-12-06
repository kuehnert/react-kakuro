import type {
  CreatePuzzleRequest,
  CreatePuzzleResponse,
  PuzzleDetail,
  PuzzleSummary,
  SaveGameRequest,
  SaveGameResponse,
  Stats,
  User,
} from '../shared/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown, keepalive = false): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
    keepalive,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? res.statusText);
  return data as T;
}

export const api = {
  me: () => request<{ user: User | null }>('GET', '/auth/me'),
  login: (email: string, password: string) => request<{ user: User }>('POST', '/auth/login', { email, password }),
  register: (name: string, email: string, password: string) =>
    request<{ user: User }>('POST', '/auth/register', { name, email, password }),
  logout: () => request<{ ok: true }>('POST', '/auth/logout'),

  puzzles: (params: { size?: string; status?: string; limit?: number; offset?: number }) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
    return request<{ items: PuzzleSummary[]; hasMore: boolean }>('GET', `/puzzles?${q}`);
  },
  puzzle: (hash: string) => request<PuzzleDetail>('GET', `/puzzles/${hash}`),
  createPuzzle: (p: CreatePuzzleRequest) => request<CreatePuzzleResponse>('POST', '/puzzles', p),

  saveGame: (hash: string, g: SaveGameRequest, keepalive = false) =>
    request<SaveGameResponse>('PUT', `/games/${hash}`, g, keepalive),
  resetGame: (hash: string) => request<{ ok: true }>('DELETE', `/games/${hash}`),
  stats: () => request<Stats>('GET', '/stats'),
};
