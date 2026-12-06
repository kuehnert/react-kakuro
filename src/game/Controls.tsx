import { maskToDigits } from '../../shared/combos';
import { compatibleCombos, type Game } from './useGame';

const btn =
  'flex items-center justify-center rounded-lg font-medium transition active:scale-95 disabled:opacity-40';

export function Keypad({ game, disabled }: { game: Game; disabled?: boolean }) {
  const { state, dispatch } = game;
  const sel = state.selected;
  const notes = sel >= 0 ? state.notes[sel] : 0;
  const entry = sel >= 0 ? state.entries[sel] : 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-9 gap-1 lg:grid-cols-3 lg:gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => {
          const active = state.notesMode ? notes & (1 << d) : entry === d;
          return (
            <button
              key={d}
              type="button"
              disabled={disabled}
              onClick={() => dispatch({ type: 'digit', digit: d })}
              className={`${btn} h-12 text-xl lg:h-14 ${
                active
                  ? 'bg-indigo-600 text-white'
                  : state.notesMode
                    ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-300 dark:bg-indigo-950 dark:text-indigo-300 dark:ring-indigo-700'
                    : 'bg-white shadow-sm ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:ring-slate-700 dark:hover:bg-slate-700'
              }`}
            >
              {d}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-4 gap-1 lg:gap-2">
        <ToolButton label="Löschen" icon="⌫" onClick={() => dispatch({ type: 'erase' })} disabled={disabled} />
        <ToolButton
          label={state.notesMode ? 'Notizen an' : 'Notizen'}
          icon="✎"
          active={state.notesMode}
          onClick={() => dispatch({ type: 'notesMode' })}
          disabled={disabled}
        />
        <ToolButton label="Zurück" icon="↶" onClick={() => dispatch({ type: 'undo' })} disabled={disabled || !state.history.length} />
        <ToolButton
          label="Fehler"
          icon="✓"
          active={state.showErrors}
          onClick={() => dispatch({ type: 'showErrors' })}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

function ToolButton(props: { label: string; icon: string; onClick: () => void; active?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      className={`${btn} h-12 flex-col gap-0.5 text-xs ${
        props.active
          ? 'bg-indigo-600 text-white'
          : 'bg-white text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-700'
      }`}
    >
      <span className="text-base leading-none">{props.icon}</span>
      {props.label}
    </button>
  );
}

/** Mögliche Kombinationen für die Läufe des gewählten Feldes */
export function CombinationHelper({ game }: { game: Game }) {
  const { layout, state } = game;
  const sel = state.selected;
  if (sel < 0) return null;
  const runs = layout.cellRuns[sel].map(r => layout.runs[r]);

  return (
    <div className="grid grid-cols-2 gap-3 text-sm">
      {runs.map(run => {
        const combos = compatibleCombos(run, state.entries);
        return (
          <div key={run.id} className="min-w-0">
            <div className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {run.dir === 0 ? '→' : '↓'} {run.sum} in {run.cells.length}
            </div>
            <div className="flex flex-wrap gap-1">
              {combos.map(({ mask, ok }) => (
                <span
                  key={mask}
                  className={`rounded px-1.5 py-0.5 font-mono text-xs ${
                    ok
                      ? 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-400 line-through dark:text-slate-600'
                  }`}
                >
                  {maskToDigits(mask).join('')}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
