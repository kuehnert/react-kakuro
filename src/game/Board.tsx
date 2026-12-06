import { memo } from 'react';
import type { Game } from './useGame';

interface Props {
  game: Game;
}

function Board({ game }: Props) {
  const { layout, state, dispatch, conflicts, badRuns, solution, solved } = game;
  const { cols, rows, white, clues, cellRuns } = layout;
  const sel = state.selected;
  const selRuns = sel >= 0 ? cellRuns[sel] : [-1, -1];
  const selDigit = sel >= 0 ? state.entries[sel] : 0;
  const cell = `calc(100cqw / ${cols})`;

  return (
    <div className="board mx-auto w-full select-none" style={{ maxWidth: `min(100%, calc((100dvh - var(--board-reserve, 16rem)) * ${cols / rows}))` }}>
      <div
        className="grid overflow-hidden rounded-lg border-2 border-slate-800 bg-slate-800 dark:border-slate-600"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: '1px' }}
        role="grid"
        aria-label="Kakuro-Spielfeld"
      >
        {Array.from({ length: cols * rows }, (_, i) => {
          if (!white[i]) {
            const clue = clues.get(i);
            const acrossBad = clue?.acrossRun !== undefined && badRuns.has(clue.acrossRun);
            const downBad = clue?.downRun !== undefined && badRuns.has(clue.downRun);
            const active = clue && (clue.acrossRun === selRuns[0] || clue.downRun === selRuns[1]);
            return (
              <div
                key={i}
                className={`relative aspect-square ${active ? 'bg-slate-600 dark:bg-slate-600' : 'bg-slate-700 dark:bg-slate-800'}`}
              >
                {clue && (
                  <>
                    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 10 10" preserveAspectRatio="none">
                      <line x1="0" y1="0" x2="10" y2="10" stroke="currentColor" strokeWidth="0.25" className="text-slate-400" />
                    </svg>
                    {clue.across !== undefined && (
                      <span
                        className={`absolute top-[6%] right-[8%] font-semibold leading-none ${acrossBad ? 'text-red-400' : 'text-white'}`}
                        style={{ fontSize: `calc(${cell} * 0.3)` }}
                      >
                        {clue.across}
                      </span>
                    )}
                    {clue.down !== undefined && (
                      <span
                        className={`absolute bottom-[6%] left-[8%] font-semibold leading-none ${downBad ? 'text-red-400' : 'text-white'}`}
                        style={{ fontSize: `calc(${cell} * 0.3)` }}
                      >
                        {clue.down}
                      </span>
                    )}
                  </>
                )}
              </div>
            );
          }

          const entry = state.entries[i];
          const notes = state.notes[i];
          const isSel = i === sel;
          const inRun = cellRuns[i][0] === selRuns[0] || cellRuns[i][1] === selRuns[1];
          const wrong = (state.showErrors && entry && entry !== solution[i]) || conflicts.has(i);
          const sameDigit = selDigit && entry === selDigit && !isSel;

          let bg = 'bg-white dark:bg-slate-900';
          if (solved) bg = 'bg-emerald-50 dark:bg-emerald-950';
          else if (isSel) bg = 'bg-indigo-200 dark:bg-indigo-800';
          else if (sameDigit) bg = 'bg-indigo-100 dark:bg-indigo-900/70';
          else if (inRun) bg = 'bg-indigo-50 dark:bg-slate-800';

          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              aria-label={`Feld ${Math.floor(i / cols) + 1}/${(i % cols) + 1}${entry ? `: ${entry}` : ''}`}
              className={`relative flex aspect-square items-center justify-center outline-none ${bg}`}
              onPointerDown={() => dispatch({ type: 'select', cell: i })}
            >
              {entry ? (
                <span
                  className={`font-semibold ${wrong ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'}`}
                  style={{ fontSize: `calc(${cell} * 0.6)` }}
                >
                  {entry}
                </span>
              ) : notes ? (
                <span className="grid h-full w-full grid-cols-3 grid-rows-3 p-[6%]">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => (
                    <span
                      key={d}
                      className="flex items-center justify-center leading-none text-indigo-700 dark:text-indigo-300"
                      style={{ fontSize: `calc(${cell} * 0.24)` }}
                    >
                      {notes & (1 << d) ? d : ''}
                    </span>
                  ))}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default memo(Board);
