/// <reference lib="webworker" />
import { generatePuzzle } from '../shared/generator';

self.onmessage = (e: MessageEvent<{ cols: number; rows: number }>) => {
  try {
    const puzzle = generatePuzzle(e.data);
    self.postMessage({ ok: true, puzzle });
  } catch (err) {
    self.postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
