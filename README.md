# Kakuro

Kakuro-Rätsel im Browser spielen, neue eindeutig lösbare Rätsel erzeugen und Spielstände speichern.

- **Frontend:** React 19, Vite, Tailwind CSS 4
- **Backend:** Hono auf Cloudflare Workers
- **Datenbank:** Cloudflare D1 (SQLite)
- **Generator & Solver:** TypeScript in `shared/`, laufen im Browser (Web Worker) und in Node-Skripten

## Funktionen

- Generator in fünf Größen (6×6 bis 15×15). Jedes Rätsel ist eindeutig und ohne Raten lösbar.
- Jedes Rätsel wird über den SHA-256 von `<Spalten>x<Zeilen>:<Felder>` eindeutig erkannt. Der Hash ist zugleich die URL (`/p/<hash>`), doppelte Rätsel werden so automatisch erkannt.
- Konto mit E-Mail und Passwort. Spielstände (Ziffern, Notizen, Zeit) werden auf dem Server gespeichert. Ohne Anmeldung landen sie im localStorage des Browsers.
- Notizen, Rückgängig, Fehleranzeige, Kombinationshilfe, „Notizen ausfüllen“, „Feld aufdecken“
- Tastatursteuerung: Pfeiltasten, 1–9, Entf, `N` (Notizmodus), Shift+Ziffer (Notiz), Strg+Z
- Optional: Massenimport von menneske.no (siehe unten)

## Projektstruktur

```
shared/      Datenmodell, Hash, Kombinationen, Solver, Generator (Frontend + Worker + Skripte)
worker/      API (Hono): Auth, Rätsel, Spielstände
src/         React-App
migrations/  D1-Schema
scripts/     generate.ts (Massen-Generierung), import-menneske.ts (optional)
tests/       Vitest
```

## Lokal entwickeln

```bash
npm install
npm run db:migrate:local   # lokale D1-Datenbank anlegen (.wrangler/)
npm run dev                # http://localhost:5173 – Frontend und API zusammen
npm test
```

## Deployment auf Cloudflare (kostenlos)

Einmalig:

```bash
npx wrangler login
npx wrangler d1 create kakuro         # die ausgegebene database_id in wrangler.jsonc eintragen
npm run db:migrate:remote
npm run deploy
```

Danach ist die App unter `https://kakuro.<dein-account>.workers.dev` erreichbar. Eine eigene Domain lässt sich im Cloudflare-Dashboard unter *Workers → kakuro → Settings → Domains & Routes* hinzufügen.

**Automatisch bei jedem Push:** Im Dashboard unter *Workers & Pages → kakuro → Settings → Build* das GitHub-Repository verbinden.
- Build command: `npm run build`
- Deploy command: `npx wrangler d1 migrations apply kakuro --remote && npx wrangler deploy`

**Registrierung schließen:** in `wrangler.jsonc` `"ALLOW_SIGNUP": "false"` setzen und neu deployen.

Free-Tier-Grenzen (Stand 2026): 100.000 Anfragen pro Tag, D1 mit 5 GB und 5 Mio. gelesenen Zeilen pro Tag. Für private Nutzung reicht das locker.

## Rätsel in großer Zahl erzeugen

```bash
npm run generate -- --size 10x10 --count 50 --apply remote
npm run generate -- --all --count 20 --apply local
```

Ohne `--apply` wird nur eine SQL-Datei in `generated/` geschrieben.

## Optional: Import von menneske.no

Die Rätsel von menneske.no sind urheberrechtlich geschützt, daher nur für den privaten Gebrauch. Das Skript lädt gedrosselt Lösungsseiten, prüft jedes Rätsel (Struktur, Eindeutigkeit), bewertet die Schwierigkeit und überspringt Duplikate per Hash.

```bash
npm run import:menneske -- --size 10x10 --from 1 --to 100 --delay 2000 --apply remote
npm run import:menneske -- --file gespeicherte-seite.html
```
