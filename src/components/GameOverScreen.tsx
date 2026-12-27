'use client';

import { getWinners } from '../../lib/game';
import { useGameStore } from '../../lib/gameState';
import { joinNames } from './joinNames';
import UndoButton from './UndoButton';
import { useDoubleTapGuard } from './useDoubleTapGuard';

/** The winner, or the winners on a tie, and everyone's final score. */
export default function GameOverScreen() {
  const players = useGameStore((s) => s.players);
  const resetGame = useGameStore((s) => s.resetGame);
  const press = useDoubleTapGuard();
  const winnerIds = getWinners(players);
  const winners = players.filter((player) => winnerIds.includes(player.id));
  const standings = [...players].sort((a, b) => b.score - a.score);

  return (
    <main className="mx-auto flex h-dvh w-full max-w-md flex-col gap-4 p-3">
      <div className="flex items-center justify-between">
        <p>Game over</p>
        <UndoButton />
      </div>

      <div className="flex min-h-32 flex-1 flex-col gap-4 overflow-y-auto">
        <h1 className="break-words text-center text-3xl font-bold">
          {joinNames(winners.map((player) => player.name))}{' '}
          {winners.length === 1 ? 'wins!' : 'share the win!'}
        </h1>
        <ol aria-label="Final scores" className="flex flex-col gap-2">
          {standings.map((player) => {
            const isWinner = winnerIds.includes(player.id);
            return (
              <li
                key={player.id}
                className={`flex items-center gap-3 rounded-lg border-2 px-4 py-2 ${
                  isWinner ? 'border-primary bg-primary/20 font-semibold' : 'border-transparent bg-base-200'
                }`}
              >
                <span className="min-w-0 flex-1 break-words">{player.name}</span>
                {isWinner && <span className="text-sm">Winner</span>}
                <span className="font-bold tabular-nums">{player.score}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-lg"
        onClick={(event) => press(event, resetGame)}
      >
        New game
      </button>
    </main>
  );
}
