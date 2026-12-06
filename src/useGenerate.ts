import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { puzzleHash } from '../shared/kakuro';
import { api } from './api';
import { useAuth } from './auth';
import { generateInWorker } from './generate';
import { saveLocalPuzzle } from './localStore';

/** Neues Rätsel erzeugen, speichern (Server oder lokal) und öffnen. */
export function useGenerate() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(
    async (cols: number, rows: number) => {
      setBusy(`${cols}x${rows}`);
      setError(null);
      try {
        const puzzle = await generateInWorker(cols, rows);
        let hash: string;
        if (user) {
          hash = (await api.createPuzzle(puzzle)).hash;
        } else {
          hash = await puzzleHash(puzzle);
          saveLocalPuzzle(hash, puzzle);
        }
        navigate(`/p/${hash}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [user, navigate],
  );

  return { generate, busy, error };
}
