/**
 * Optional: Massenimport von Lösungsseiten von menneske.no.
 * Die Rätsel sind urheberrechtlich geschützt – nur für den privaten Gebrauch.
 *
 *   npm run import:menneske -- --size 10x10 --from 1 --to 100 [--delay 1500] [--apply local|remote]
 *   npm run import:menneske -- --file seite.html     (lokale HTML-Datei parsen)
 */
import { readFileSync } from 'node:fs';
import { analyze, validatePuzzle, type Puzzle } from '../shared/kakuro';
import { rateDifficulty, solve } from '../shared/solver';
import { parseArgs, toInsertSql, writeAndApply, type PuzzleRow } from './lib';

/** Parst die Lösungstabelle einer menneske-Seite. */
export function parseMenneske(html: string): Puzzle | null {
  const start = html.indexOf('<table class="kakurotable"');
  if (start < 0) return null;
  let body = html.slice(start);
  // verschachtelte Hinweis-Tabellen entfernen
  body = body.replace(/<table class="infotable"[\s\S]*?<\/table>/g, '');
  body = body.slice(0, body.indexOf('</table>'));
  const rows = body.split(/<tr>/).slice(1);
  let cols = 0;
  let cells = '';
  for (const row of rows) {
    const tds = [...row.matchAll(/<td class="(\w+)">([^<]*)/g)];
    if (tds.length === 0) continue;
    if (cols && tds.length !== cols) return null;
    cols = tds.length;
    for (const [, cls, text] of tds) {
      if (cls === 'white') {
        const d = text.trim();
        if (!/^[1-9]$/.test(d)) return null;
        cells += d;
      } else cells += '0';
    }
  }
  const rowCount = cols ? cells.length / cols : 0;
  return cols ? { cols, rows: rowCount, cells } : null;
}

function check(p: Puzzle, label: string): PuzzleRow | null {
  const err = validatePuzzle(p);
  if (err) {
    console.warn(`${label}: ungültig (${err})`);
    return null;
  }
  const layout = analyze(p);
  if (solve(layout, { limit: 2 }).count !== 1) {
    console.warn(`${label}: nicht eindeutig lösbar, übersprungen`);
    return null;
  }
  return { ...p, difficulty: rateDifficulty(layout), source: 'menneske', sourceRef: label };
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rows: PuzzleRow[] = [];

  if (args.file) {
    const p = parseMenneske(readFileSync(args.file, 'utf8'));
    if (!p) throw new Error('Keine Kakuro-Tabelle gefunden');
    const row = check(p, args.file);
    if (row) rows.push(row);
  } else {
    const size = args.size ?? '10x10';
    const from = Number(args.from ?? 1);
    const to = Number(args.to ?? from + 9);
    const delay = Number(args.delay ?? 1500);
    for (let n = from; n <= to; n++) {
      const url = `https://menneske.no/kakuro/${size}/eng/solution.html?number=${n}`;
      try {
        const res = await fetch(url, { headers: { 'User-Agent': 'kakuro-import (private use)' } });
        if (!res.ok) {
          console.warn(`#${n}: HTTP ${res.status}`);
        } else {
          const p = parseMenneske(await res.text());
          const row = p && check(p, `${size}#${n}`);
          if (row) rows.push(row);
          console.log(`#${n}: ${row ? 'ok' : 'übersprungen'}`);
        }
      } catch (e) {
        console.warn(`#${n}: ${e instanceof Error ? e.message : e}`);
      }
      if (n < to) await sleep(delay);
    }
  }

  if (rows.length === 0) {
    console.log('Nichts zu importieren.');
    return;
  }
  writeAndApply(await toInsertSql(rows), 'menneske', args.apply);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
