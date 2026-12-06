import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { PuzzleSummary } from '../../shared/api';
import { SIZE_PRESETS } from '../../shared/generator';
import { DIFFICULTY_LABELS, shortHash } from '../../shared/kakuro';
import { api } from '../api';
import { useAuth } from '../auth';
import { formatTime } from '../game/useGame';
import { listLocalGames } from '../localStore';

const PAGE = 30;

export default function PuzzleList() {
  const { user, loading } = useAuth();
  const [size, setSize] = useState('');
  const [status, setStatus] = useState('');
  const [items, setItems] = useState<PuzzleSummary[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (offset: number) => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.puzzles({ size, status: user ? status : '', limit: PAGE, offset });
      setItems(prev => (offset === 0 ? r.items : [...prev, ...r.items]));
      setHasMore(r.hasMore);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!loading) load(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, status, user, loading]);

  const local = user ? [] : listLocalGames().filter(g => !size || `${g.cols}x${g.rows}` === size);

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1 text-sm ring-1 ${
      active
        ? 'bg-indigo-600 text-white ring-indigo-600'
        : 'bg-white ring-slate-200 hover:ring-indigo-300 dark:bg-slate-900 dark:ring-slate-700'
    }`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold">Rätsel</h1>

      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className={chip(size === '')} onClick={() => setSize('')}>
          Alle Größen
        </button>
        {SIZE_PRESETS.map(p => (
          <button key={p.id} type="button" className={chip(size === p.id)} onClick={() => setSize(p.id)}>
            {p.cols}×{p.rows}
          </button>
        ))}
      </div>
      {user && (
        <div className="mb-6 flex flex-wrap gap-2">
          {[
            ['', 'Alle'],
            ['open', 'Neu'],
            ['playing', 'Angefangen'],
            ['solved', 'Gelöst'],
          ].map(([v, label]) => (
            <button key={v} type="button" className={chip(status === v)} onClick={() => setStatus(v)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {local.length > 0 && (
        <>
          <h2 className="mt-6 mb-2 font-semibold">In diesem Browser</h2>
          <ul className="mb-6 divide-y divide-slate-200 overflow-hidden rounded-xl bg-white ring-1 ring-slate-200 dark:divide-slate-800 dark:bg-slate-900 dark:ring-slate-800">
            {local.map(g => (
              <Row key={g.hash} hash={g.hash} cols={g.cols} rows={g.rows} difficulty={g.difficulty} status={g.solved ? 'solved' : 'playing'} />
            ))}
          </ul>
          <h2 className="mb-2 font-semibold">Alle Rätsel</h2>
        </>
      )}

      {error && <p className="text-red-600">{error}</p>}
      {items.length === 0 && !busy && !error && <p className="text-slate-500">Keine Rätsel gefunden.</p>}
      {items.length > 0 && (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl bg-white ring-1 ring-slate-200 dark:divide-slate-800 dark:bg-slate-900 dark:ring-slate-800">
          {items.map(p => (
            <Row key={p.hash} {...p} />
          ))}
        </ul>
      )}
      {hasMore && (
        <button
          type="button"
          disabled={busy}
          onClick={() => load(items.length)}
          className="mt-4 w-full rounded-lg bg-white py-2 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60 dark:bg-slate-900 dark:ring-slate-800"
        >
          {busy ? 'Lade …' : 'Mehr laden'}
        </button>
      )}
    </div>
  );
}

function Row(p: {
  hash: string;
  cols: number;
  rows: number;
  difficulty: number;
  status?: PuzzleSummary['status'];
  elapsedMs?: number | null;
  source?: string;
}) {
  return (
    <li>
      <Link to={`/p/${p.hash}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800">
        <span className="w-16 font-semibold">
          {p.cols}×{p.rows}
        </span>
        <span className="w-24 text-sm text-slate-600 dark:text-slate-400">{DIFFICULTY_LABELS[p.difficulty]}</span>
        <span className="font-mono text-xs text-slate-400">#{shortHash(p.hash)}</span>
        {p.source && p.source !== 'generated' && (
          <span className="rounded bg-slate-100 px-1.5 text-xs text-slate-500 dark:bg-slate-800">{p.source}</span>
        )}
        <span className="ml-auto text-sm">
          {p.status === 'solved' && (
            <span className="text-emerald-600 dark:text-emerald-400">
              ✓ {p.elapsedMs != null ? formatTime(p.elapsedMs) : 'gelöst'}
            </span>
          )}
          {p.status === 'playing' && <span className="text-amber-600 dark:text-amber-400">angefangen</span>}
        </span>
      </Link>
    </li>
  );
}
