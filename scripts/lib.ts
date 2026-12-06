/**
 * Hilfsfunktionen für die Kommandozeilen-Skripte: SQL-Erzeugung und Ausführung über wrangler.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { puzzleHash, type Puzzle } from '../shared/kakuro';

export interface PuzzleRow extends Puzzle {
  difficulty: number;
  source: string;
  sourceRef?: string;
}

const q = (s: string | number | null | undefined) =>
  s == null ? 'NULL' : typeof s === 'number' ? String(s) : `'${s.replace(/'/g, "''")}'`;

export async function toInsertSql(rows: PuzzleRow[]): Promise<string> {
  const now = Date.now();
  const lines: string[] = [];
  for (const [i, r] of rows.entries()) {
    const hash = await puzzleHash(r);
    lines.push(
      `INSERT OR IGNORE INTO puzzles (hash, cols, rows, cells, difficulty, source, source_ref, created_at) VALUES (${q(hash)}, ${r.cols}, ${r.rows}, ${q(r.cells)}, ${r.difficulty}, ${q(r.source)}, ${q(r.sourceRef)}, ${now + i});`,
    );
  }
  return lines.join('\n') + '\n';
}

/** Schreibt die SQL-Datei und spielt sie optional per wrangler ein. */
export function writeAndApply(sql: string, name: string, apply?: string) {
  mkdirSync('generated', { recursive: true });
  const file = join('generated', `${name}-${Date.now()}.sql`);
  writeFileSync(file, sql);
  console.log(`SQL geschrieben: ${file}`);
  if (apply === 'local' || apply === 'remote') {
    execFileSync('npx', ['wrangler', 'd1', 'execute', 'kakuro', `--${apply}`, `--file=${file}`, '--yes'], {
      stdio: 'inherit',
    });
  } else {
    console.log(`Einspielen mit:\n  npx wrangler d1 execute kakuro --remote --file=${file}`);
  }
}

/** Minimaler Argument-Parser: --key value / --flag */
export function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      out[key] = next;
      i++;
    } else out[key] = 'true';
  }
  return out;
}
