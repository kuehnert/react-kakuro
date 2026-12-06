import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { Stats } from '../../shared/api';
import { SIZE_PRESETS } from '../../shared/generator';
import { DIFFICULTY_LABELS, shortHash } from '../../shared/kakuro';
import { api } from '../api';
import { useAuth } from '../auth';
import { formatTime } from '../game/useGame';
import { listLocalGames } from '../localStore';
import { useGenerate } from '../useGenerate';

interface Recent {
  hash: string;
  cols: number;
  rows: number;
  difficulty: number;
  elapsedMs: number | null;
}

export default function Home() {
  const { user, loading } = useAuth();
  const { generate, busy, error } = useGenerate();
  const [recent, setRecent] = useState<Recent[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (loading) return;
    if (user) {
      api
        .puzzles({ status: 'playing', limit: 6 })
        .then(r => setRecent(r.items))
        .catch(() => setRecent([]));
      api.stats().then(setStats).catch(() => setStats(null));
    } else {
      setRecent(
        listLocalGames()
          .filter(g => !g.solved)
          .slice(0, 6)
          .map(g => ({ ...g, elapsedMs: null })),
      );
      setStats(null);
    }
  }, [user, loading]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <section className="mb-10">
        <h1 className="mb-1 text-2xl font-bold">Neues Rätsel</h1>
        <p className="mb-5 text-slate-600 dark:text-slate-400">
          Wähle eine Größe – jedes Rätsel wird frisch erzeugt und ist eindeutig lösbar.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {SIZE_PRESETS.map(p => (
            <button
              key={p.id}
              type="button"
              disabled={!!busy}
              onClick={() => generate(p.cols, p.rows)}
              className="group flex flex-col items-center gap-2 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-indigo-300 disabled:opacity-60 dark:bg-slate-900 dark:ring-slate-800 dark:hover:ring-indigo-700"
            >
              <MiniGrid n={p.cols} />
              <span className="font-semibold">{p.label}</span>
              <span className="text-sm text-slate-500 dark:text-slate-400">
                {busy === p.id ? 'Erzeuge …' : `${p.cols}×${p.rows}`}
              </span>
            </button>
          ))}
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </section>

      {recent.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 text-lg font-semibold">Weiterspielen</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map(r => (
              <li key={r.hash}>
                <Link
                  to={`/p/${r.hash}`}
                  className="flex items-center justify-between rounded-lg bg-white px-4 py-3 ring-1 ring-slate-200 hover:ring-indigo-300 dark:bg-slate-900 dark:ring-slate-800"
                >
                  <span>
                    <span className="font-medium">
                      {r.cols}×{r.rows}
                    </span>{' '}
                    <span className="text-sm text-slate-500">{DIFFICULTY_LABELS[r.difficulty]}</span>
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    {r.elapsedMs != null ? formatTime(r.elapsedMs) : `#${shortHash(r.hash)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {stats && (
        <section className="mb-10 grid grid-cols-3 gap-3 text-center">
          <Stat label="Gespielt" value={stats.total} />
          <Stat label="Gelöst" value={stats.solved} />
          <Stat label="Angefangen" value={stats.playing} />
        </section>
      )}

      {!loading && !user && (
        <section className="rounded-xl bg-indigo-50 p-5 text-sm ring-1 ring-indigo-100 dark:bg-indigo-950/50 dark:ring-indigo-900">
          <p className="mb-2 font-medium">Spielstände geräteübergreifend speichern?</p>
          <p className="text-slate-600 dark:text-slate-400">
            Ohne Anmeldung werden deine Spiele nur in diesem Browser gespeichert.{' '}
            <Link to="/registrieren" className="text-indigo-600 underline dark:text-indigo-400">
              Konto anlegen
            </Link>{' '}
            oder{' '}
            <Link to="/login" className="text-indigo-600 underline dark:text-indigo-400">
              anmelden
            </Link>
            .
          </p>
        </section>
      )}

      <section className="mt-10 text-sm text-slate-500 dark:text-slate-400">
        <h2 className="mb-2 font-semibold text-slate-700 dark:text-slate-300">So geht's</h2>
        <p>
          Trage in jedes weiße Feld eine Ziffer von 1 bis 9 ein. Die Ziffern eines waagerechten bzw. senkrechten
          Abschnitts ergeben die Summe im Hinweisfeld links bzw. oberhalb – und keine Ziffer darf sich innerhalb eines
          Abschnitts wiederholen. Tastatur: Pfeiltasten, 1–9, Entf, <kbd>N</kbd> für Notizen, <kbd>Shift</kbd>+Ziffer für
          eine einzelne Notiz, <kbd>Strg</kbd>+<kbd>Z</kbd> zum Rückgängigmachen.
        </p>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}

function MiniGrid({ n }: { n: number }) {
  const size = 48;
  const cell = size / n;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="text-slate-300 dark:text-slate-700">
      {Array.from({ length: n * n }, (_, i) => {
        const r = Math.floor(i / n);
        const c = i % n;
        const dark = r === 0 || c === 0 || (r * 7 + c * 3) % 5 === 0;
        return (
          <rect
            key={i}
            x={c * cell + 0.5}
            y={r * cell + 0.5}
            width={cell - 1}
            height={cell - 1}
            rx={cell / 6}
            className={dark ? 'fill-slate-600 dark:fill-slate-500' : 'fill-current group-hover:fill-indigo-200 dark:group-hover:fill-indigo-900'}
          />
        );
      })}
    </svg>
  );
}
