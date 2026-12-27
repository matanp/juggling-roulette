'use client';

import { useGameStore } from '../../lib/gameState';

/** Placeholder for a game in progress. The real play screen replaces this file's contents. */
export default function PlayScreen() {
  const currentPlayer = useGameStore((s) => s.players.find((p) => p.id === s.currentPlayerId));
  const resetGame = useGameStore((s) => s.resetGame);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center gap-8 p-4 text-center">
      <h1 className="max-w-full break-words text-3xl font-bold">{currentPlayer?.name}&apos;s turn</h1>
      <button type="button" className="btn btn-outline" onClick={resetGame}>
        End game and return to setup
      </button>
    </main>
  );
}
