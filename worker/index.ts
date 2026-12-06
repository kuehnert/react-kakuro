import { Hono, type Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type {
  CreatePuzzleRequest,
  CreatePuzzleResponse,
  GameState,
  PuzzleDetail,
  PuzzleSummary,
  SaveGameRequest,
  SaveGameResponse,
  Stats,
  User,
} from '../shared/api';
import { puzzleHash, validatePuzzle } from '../shared/kakuro';
import { createSession, destroySession, hashPassword, loadUser, verifyPassword } from './auth';
import type { AppEnv } from './env';

const app = new Hono<AppEnv>().basePath('/api');

app.use(async (c, next) => {
  c.set('user', await loadUser(c));
  await next();
});

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: 'Interner Fehler' }, 500);
});

function requireUser(c: Context<AppEnv>): User {
  const user = c.get('user');
  if (!user) throw new HTTPException(401, { message: 'Bitte anmelden' });
  return user;
}

async function body<T>(c: Context<AppEnv>): Promise<Partial<T>> {
  try {
    return (await c.req.json()) as Partial<T>;
  } catch {
    throw new HTTPException(400, { message: 'Ungültige Anfrage' });
  }
}

const HASH_RE = /^[0-9a-f]{64}$/;

// ---------------------------------------------------------------------------
// Auth

app.get('/auth/me', c => c.json({ user: c.get('user') }));

app.post('/auth/register', async c => {
  if (c.env.ALLOW_SIGNUP === 'false') throw new HTTPException(403, { message: 'Registrierung ist geschlossen' });
  const { name, email, password } = await body<{ name: string; email: string; password: string }>(c);
  const cleanName = String(name ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  if (cleanName.length < 2 || cleanName.length > 32) throw new HTTPException(400, { message: 'Name: 2–32 Zeichen' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new HTTPException(400, { message: 'Ungültige E-Mail' });
  if (typeof password !== 'string' || password.length < 8) {
    throw new HTTPException(400, { message: 'Passwort: mindestens 8 Zeichen' });
  }
  const exists = await c.env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(cleanEmail).first();
  if (exists) throw new HTTPException(409, { message: 'E-Mail ist bereits registriert' });

  const result = await c.env.DB.prepare(
    'INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?) RETURNING id',
  )
    .bind(cleanEmail, cleanName, await hashPassword(password), Date.now())
    .first<{ id: number }>();
  await createSession(c, result!.id);
  return c.json({ user: { id: result!.id, name: cleanName, email: cleanEmail } }, 201);
});

app.post('/auth/login', async c => {
  const { email, password } = await body<{ email: string; password: string }>(c);
  const row = await c.env.DB.prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?')
    .bind(String(email ?? '').trim().toLowerCase())
    .first<User & { password_hash: string }>();
  if (!row || typeof password !== 'string' || !(await verifyPassword(password, row.password_hash))) {
    throw new HTTPException(401, { message: 'E-Mail oder Passwort falsch' });
  }
  await c.env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()).run();
  await createSession(c, row.id);
  return c.json({ user: { id: row.id, name: row.name, email: row.email } });
});

app.post('/auth/logout', async c => {
  await destroySession(c);
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Rätsel

app.get('/puzzles', async c => {
  const user = c.get('user');
  const size = c.req.query('size');
  const status = c.req.query('status'); // open | playing | solved
  const limit = Math.min(Number(c.req.query('limit') ?? 50) || 50, 200);
  const offset = Math.max(Number(c.req.query('offset') ?? 0) || 0, 0);

  const where: string[] = [];
  const params: (string | number)[] = [user?.id ?? -1];
  const m = size?.match(/^(\d+)x(\d+)$/);
  if (m) {
    where.push('p.cols = ? AND p.rows = ?');
    params.push(Number(m[1]), Number(m[2]));
  }
  if (status === 'open') where.push('g.user_id IS NULL');
  if (status === 'playing') where.push('g.user_id IS NOT NULL AND g.solved_at IS NULL');
  if (status === 'solved') where.push('g.solved_at IS NOT NULL');

  const { results } = await c.env.DB.prepare(
    `SELECT p.hash, p.cols, p.rows, p.difficulty, p.source, p.created_at,
            g.user_id AS g_user, g.solved_at, g.elapsed_ms
       FROM puzzles p
       LEFT JOIN games g ON g.puzzle_hash = p.hash AND g.user_id = ?
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?`,
  )
    .bind(...params, limit + 1, offset)
    .all<{
      hash: string;
      cols: number;
      rows: number;
      difficulty: number;
      source: string;
      created_at: number;
      g_user: number | null;
      solved_at: number | null;
      elapsed_ms: number | null;
    }>();

  const items: PuzzleSummary[] = results.slice(0, limit).map(r => ({
    hash: r.hash,
    cols: r.cols,
    rows: r.rows,
    difficulty: r.difficulty,
    source: r.source,
    createdAt: r.created_at,
    status: r.g_user == null ? null : r.solved_at ? 'solved' : 'playing',
    elapsedMs: r.elapsed_ms,
  }));
  return c.json({ items, hasMore: results.length > limit });
});

app.get('/puzzles/:hash', async c => {
  const hash = c.req.param('hash');
  if (!HASH_RE.test(hash)) throw new HTTPException(400, { message: 'Ungültiger Hash' });
  const user = c.get('user');
  const row = await c.env.DB.prepare(
    `SELECT p.*, u.name AS creator,
            g.state, g.elapsed_ms, g.solved_at, g.updated_at
       FROM puzzles p
       LEFT JOIN users u ON u.id = p.created_by
       LEFT JOIN games g ON g.puzzle_hash = p.hash AND g.user_id = ?
      WHERE p.hash = ?`,
  )
    .bind(user?.id ?? -1, hash)
    .first<Record<string, unknown>>();
  if (!row) throw new HTTPException(404, { message: 'Rätsel nicht gefunden' });

  const detail: PuzzleDetail = {
    hash,
    cols: row.cols as number,
    rows: row.rows as number,
    cells: row.cells as string,
    difficulty: row.difficulty as number,
    source: row.source as string,
    sourceRef: (row.source_ref as string) ?? null,
    createdAt: row.created_at as number,
    creator: (row.creator as string) ?? null,
    game: row.state
      ? {
          state: JSON.parse(row.state as string) as GameState,
          elapsedMs: row.elapsed_ms as number,
          solvedAt: (row.solved_at as number) ?? null,
          updatedAt: row.updated_at as number,
        }
      : null,
  };
  return c.json(detail);
});

app.post('/puzzles', async c => {
  const user = requireUser(c);
  const input = await body<CreatePuzzleRequest>(c);
  const puzzle = { cols: Number(input.cols), rows: Number(input.rows), cells: String(input.cells ?? '') };
  const error = validatePuzzle(puzzle);
  if (error) throw new HTTPException(400, { message: error });
  const difficulty = Math.min(Math.max(Math.round(Number(input.difficulty) || 0), 0), 4);

  const hash = await puzzleHash(puzzle);
  const res = await c.env.DB.prepare(
    `INSERT OR IGNORE INTO puzzles (hash, cols, rows, cells, difficulty, source, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, 'generated', ?, ?)`,
  )
    .bind(hash, puzzle.cols, puzzle.rows, puzzle.cells, difficulty, user.id, Date.now())
    .run();
  const response: CreatePuzzleResponse = { hash, created: res.meta.changes > 0 };
  return c.json(response, response.created ? 201 : 200);
});

// ---------------------------------------------------------------------------
// Spielstände

function validState(state: unknown, length: number): state is GameState {
  if (!state || typeof state !== 'object') return false;
  const s = state as GameState;
  return (
    typeof s.entries === 'string' &&
    s.entries.length === length &&
    /^[0-9]*$/.test(s.entries) &&
    Array.isArray(s.notes) &&
    s.notes.length === length &&
    s.notes.every(n => Number.isInteger(n) && n >= 0 && n <= 0b1111111110)
  );
}

app.put('/games/:hash', async c => {
  const user = requireUser(c);
  const hash = c.req.param('hash');
  const input = await body<SaveGameRequest>(c);
  const puzzle = await c.env.DB.prepare('SELECT cells FROM puzzles WHERE hash = ?')
    .bind(hash)
    .first<{ cells: string }>();
  if (!puzzle) throw new HTTPException(404, { message: 'Rätsel nicht gefunden' });
  if (!validState(input.state, puzzle.cells.length)) throw new HTTPException(400, { message: 'Ungültiger Spielstand' });

  const elapsed = Math.max(0, Math.round(Number(input.elapsedMs) || 0));
  const solved = input.state.entries === puzzle.cells;
  const now = Date.now();
  const row = await c.env.DB.prepare(
    `INSERT INTO games (user_id, puzzle_hash, state, elapsed_ms, started_at, updated_at, solved_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6)
     ON CONFLICT (user_id, puzzle_hash) DO UPDATE SET
       state = excluded.state,
       elapsed_ms = CASE WHEN games.solved_at IS NULL THEN excluded.elapsed_ms ELSE games.elapsed_ms END,
       updated_at = excluded.updated_at,
       solved_at = COALESCE(games.solved_at, excluded.solved_at)
     RETURNING solved_at`,
  )
    .bind(user.id, hash, JSON.stringify(input.state), elapsed, now, solved ? now : null)
    .first<{ solved_at: number | null }>();
  const response: SaveGameResponse = { solved, solvedAt: row?.solved_at ?? null };
  return c.json(response);
});

app.delete('/games/:hash', async c => {
  const user = requireUser(c);
  await c.env.DB.prepare('DELETE FROM games WHERE user_id = ? AND puzzle_hash = ?')
    .bind(user.id, c.req.param('hash'))
    .run();
  return c.json({ ok: true });
});

app.get('/stats', async c => {
  const user = requireUser(c);
  const row = await c.env.DB.prepare(
    `SELECT COUNT(*) AS total,
            COUNT(solved_at) AS solved
       FROM games WHERE user_id = ?`,
  )
    .bind(user.id)
    .first<{ total: number; solved: number }>();
  const stats: Stats = { total: row?.total ?? 0, solved: row?.solved ?? 0, playing: (row?.total ?? 0) - (row?.solved ?? 0) };
  return c.json(stats);
});

app.notFound(c => c.json({ error: 'Nicht gefunden' }, 404));

export default app;
