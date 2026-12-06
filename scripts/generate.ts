/**
 * Erzeugt viele Rätsel auf einmal und schreibt sie als SQL (optional direkt in D1).
 *
 *   npm run generate -- --size 10x10 --count 50 [--apply local|remote]
 *   npm run generate -- --all --count 20 --apply remote
 */
import { findPreset, generatePuzzle, SIZE_PRESETS } from '../shared/generator';
import { parseArgs, toInsertSql, writeAndApply, type PuzzleRow } from './lib';

const args = parseArgs(process.argv.slice(2));
const count = Number(args.count ?? 10);
const sizes = args.all
  ? SIZE_PRESETS.map(p => p.id)
  : String(args.size ?? '10x10').split(',');

const rows: PuzzleRow[] = [];
for (const size of sizes) {
  const m = size.match(/^(\d+)x(\d+)$/);
  if (!m) throw new Error(`Ungültige Größe: ${size}`);
  const cols = Number(m[1]);
  const rowsN = Number(m[2]);
  if (!findPreset(size)) console.warn(`Hinweis: ${size} ist keine Standardgröße.`);
  for (let i = 0; i < count; i++) {
    const t = Date.now();
    const p = generatePuzzle({ cols, rows: rowsN });
    rows.push({ ...p, source: 'generated' });
    process.stdout.write(`\r${size}: ${i + 1}/${count} (${Date.now() - t} ms)   `);
  }
  process.stdout.write('\n');
}

writeAndApply(await toInsertSql(rows), 'generated', args.apply);
