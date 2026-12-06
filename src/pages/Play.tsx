import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { PuzzleDetail } from '../../shared/api';
import { DIFFICULTY_LABELS, shortHash } from '../../shared/kakuro';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import Board from '../game/Board';
import { CombinationHelper, Keypad } from '../game/Controls';
import { formatTime, useGame } from '../game/useGame';
import { clearLocalGame, loadLocalGame, loadLocalPuzzle, saveLocalGame } from '../localStore';
import { useGenerate } from '../useGenerate';

export default function Play() {
  const { hash = '' } = useParams();
  const { user, loading: authLoading } = useAuth();
  const [puzzle, setPuzzle] = useState<PuzzleDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    setPuzzle(null);
    setError(null);
    api
      .puzzle(hash)
      .then(p => !cancelled && setPuzzle(user ? p : { ...p, game: loadLocalGame(hash) }))
      .catch((e: unknown) => {
        if (cancelled) return;
        const local = loadLocalPuzzle(hash);
        if (local) setPuzzle(local);
        else setError(e instanceof ApiError && e.status === 404 ? 'Rätsel nicht gefunden.' : 'Rätsel konnte nicht geladen werden.');
      });
    return () => {
      cancelled = true;
    };
  }, [hash, authLoading, user?.id]);

  if (error)
    return (
      <div className="p-8 text-center">
        <p className="mb-4">{error}</p>
        <Link to="/" className="text-indigo-600 underline">
          Zur Startseite
        </Link>
      </div>
    );
  if (!puzzle) return <div className="p-8 text-center text-slate-500">Lade Rätsel …</div>;
  return <PlayGame key={puzzle.hash + (user?.id ?? '')} puzzle={puzzle} />;
}

function PlayGame({ puzzle }: { puzzle: PuzzleDetail }) {
  const { user } = useAuth();
  const remote = puzzle.source !== 'local' && !!user;
  const game = useGame({
    puzzle,
    initial: puzzle.game?.state,
    initialElapsed: puzzle.game?.elapsedMs ?? 0,
    alreadySolved: !!puzzle.game?.solvedAt,
  });
  const { dispatch, solved, gameState, elapsed, elapsedRef } = game;
  const { generate, busy, error: genError } = useGenerate();
  const [saveError, setSaveError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // ---- Speichern (verzögert, und beim Verlassen der Seite)
  const dirty = useRef(false);
  const first = useRef(true);
  const save = useCallback(
    (keepalive = false) => {
      if (!dirty.current) return;
      dirty.current = false;
      const isSolved = gameState.entries === puzzle.cells;
      if (remote) {
        api
          .saveGame(puzzle.hash, { state: gameState, elapsedMs: elapsedRef.current }, keepalive)
          .then(() => setSaveError(false))
          .catch(() => {
            dirty.current = true;
            setSaveError(true);
          });
      } else {
        saveLocalGame(puzzle.hash, gameState, elapsedRef.current, isSolved);
      }
    },
    [gameState, puzzle, remote, elapsedRef],
  );

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    dirty.current = true;
    const id = setTimeout(() => save(), solved ? 0 : 1000);
    return () => clearTimeout(id);
  }, [gameState, save, solved]);

  // Zeit regelmäßig mitspeichern
  useEffect(() => {
    if (solved) return;
    const id = setInterval(() => {
      dirty.current = true;
      save();
    }, 30_000);
    return () => clearInterval(id);
  }, [save, solved]);

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden') {
        dirty.current = true;
        saveRef.current(true);
      }
    };
    document.addEventListener('visibilitychange', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      dirty.current = true;
      saveRef.current(true);
    };
  }, []);

  // ---- Tastatur
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        dispatch({ type: 'undo' });
        e.preventDefault();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const moves: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };
      if (moves[e.key]) {
        dispatch({ type: 'move', dr: moves[e.key][0], dc: moves[e.key][1] });
      } else if (/^Digit[1-9]$/.test(e.code) || /^Numpad[1-9]$/.test(e.code)) {
        dispatch({ type: 'digit', digit: Number(e.code.slice(-1)), note: e.shiftKey ? true : undefined });
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        dispatch({ type: 'erase' });
      } else if (e.key === 'n' || e.key === ' ') {
        dispatch({ type: 'notesMode' });
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch]);

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const resetGame = () => {
    if (!confirm('Spielstand wirklich zurücksetzen?')) return;
    dispatch({ type: 'reset' });
    if (remote) api.resetGame(puzzle.hash).catch(() => undefined);
    else clearLocalGame(puzzle.hash);
    setMenuOpen(false);
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-3 px-2 py-3 [--board-reserve:17rem] sm:px-4 lg:flex-row lg:items-start lg:gap-6 lg:[--board-reserve:7rem]">
      <div className="min-w-0 flex-1">
        <Board game={game} />
      </div>

      <aside className="flex w-full flex-col gap-3 lg:w-80 lg:shrink-0">
        <div className="flex items-center justify-between gap-2 text-sm">
          <div className="flex flex-wrap items-center gap-x-2 text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {puzzle.cols}×{puzzle.rows}
            </span>
            <span>{DIFFICULTY_LABELS[puzzle.difficulty] || ''}</span>
            <span className="font-mono text-xs" title={puzzle.hash}>
              #{shortHash(puzzle.hash)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base tabular-nums">{formatTime(elapsed)}</span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen(o => !o)}
                className="rounded-lg px-2 py-1 text-lg hover:bg-slate-200 dark:hover:bg-slate-800"
                aria-label="Weitere Aktionen"
              >
                ⋯
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-lg bg-white text-sm shadow-lg ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
                  <MenuItem onClick={() => (dispatch({ type: 'autoNotes' }), setMenuOpen(false))}>Notizen ausfüllen</MenuItem>
                  <MenuItem onClick={() => (dispatch({ type: 'reveal' }), setMenuOpen(false))}>Feld aufdecken</MenuItem>
                  <MenuItem onClick={() => (copyLink(), setMenuOpen(false))}>Link kopieren</MenuItem>
                  <MenuItem onClick={resetGame} danger>
                    Zurücksetzen
                  </MenuItem>
                </div>
              )}
            </div>
          </div>
        </div>

        {solved ? (
          <div className="rounded-xl bg-emerald-50 p-4 text-center ring-1 ring-emerald-200 dark:bg-emerald-950 dark:ring-emerald-800">
            <div className="text-lg font-semibold text-emerald-800 dark:text-emerald-200">Gelöst! 🎉</div>
            <div className="mb-3 text-sm text-emerald-700 dark:text-emerald-300">Zeit: {formatTime(elapsed)}</div>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => generate(puzzle.cols, puzzle.rows)}
              className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {busy ? 'Erzeuge …' : `Neues ${puzzle.cols}×${puzzle.rows}-Rätsel`}
            </button>
            {genError && <p className="mt-2 text-sm text-red-600">{genError}</p>}
          </div>
        ) : (
          <>
            <Keypad game={game} />
            <div className="hidden rounded-xl bg-white p-3 ring-1 ring-slate-200 sm:block dark:bg-slate-900 dark:ring-slate-800">
              <CombinationHelper game={game} />
            </div>
          </>
        )}

        <div className="text-xs text-slate-500 dark:text-slate-400">
          {copied && <span className="mr-2 text-emerald-600">Link kopiert.</span>}
          {saveError && <span className="mr-2 text-red-600">Speichern fehlgeschlagen – wird erneut versucht.</span>}
          {!user && (
            <span>
              Spielstand wird nur in diesem Browser gespeichert.{' '}
              <Link to="/login" className="text-indigo-600 underline dark:text-indigo-400">
                Anmelden
              </Link>
            </span>
          )}
          {user && puzzle.source === 'local' && <span>Dieses Rätsel wurde ohne Anmeldung erzeugt und ist nur lokal gespeichert.</span>}
        </div>
      </aside>
    </div>
  );
}

function MenuItem(props: { onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`block w-full px-4 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700 ${props.danger ? 'text-red-600 dark:text-red-400' : ''}`}
    >
      {props.children}
    </button>
  );
}
