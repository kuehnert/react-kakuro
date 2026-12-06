import type { GeneratedPuzzle } from '../shared/generator';

/** Erzeugt ein Rätsel in einem Web Worker, damit die Oberfläche flüssig bleibt. */
export function generateInWorker(cols: number, rows: number): Promise<GeneratedPuzzle> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ ok: boolean; puzzle?: GeneratedPuzzle; error?: string }>) => {
      worker.terminate();
      if (e.data.ok) resolve(e.data.puzzle!);
      else reject(new Error(e.data.error));
    };
    worker.onerror = e => {
      worker.terminate();
      reject(new Error(e.message));
    };
    worker.postMessage({ cols, rows });
  });
}
