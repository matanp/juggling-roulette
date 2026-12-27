'use client';

import { availableTypes, calculateScore } from '../../lib/game';
import { useGameStore } from '../../lib/gameState';
import { TYPE_STYLES } from './cardTypes';
import DeckPiles from './DeckPiles';
import DrawActions from './DrawActions';
import Scoreboard from './Scoreboard';
import TrickSequence from './TrickSequence';

/** A game in progress. Only the trick scrolls, so the scores and the buttons stay in place. */
export default function PlayScreen() {
  const { phase, players, currentPlayerId, goal, decks, trick, attemptsRemaining } = useGameStore();
  const { draw, stopAndAttempt, resetGame } = useGameStore();
  const currentPlayer = players.find((p) => p.id === currentPlayerId);
  const lastCard = trick.at(-1);
  const points = calculateScore(trick.length);

  function endGame() {
    if (window.confirm('End this game and return to setup? The scores will be lost.')) resetGame();
  }

  return (
    <main className="mx-auto flex h-dvh w-full max-w-md flex-col gap-2 p-3">
      <div className="relative">
        <Scoreboard players={players} currentPlayerId={currentPlayerId} goal={goal} />
        <button
          type="button"
          className="btn btn-ghost btn-xs absolute right-0 top-0"
          onClick={endGame}
        >
          End game
        </button>
      </div>

      <h1 className="break-words text-center text-xl font-bold leading-tight">
        {currentPlayer?.name}&apos;s turn
      </h1>

      <DeckPiles decks={decks} />

      {/* The minimum height keeps the trick usable on a very short screen, where the page scrolls */}
      <div className="min-h-32 flex-1 overflow-y-auto">
        <TrickSequence trick={trick} />
      </div>
      <p role="status" className="sr-only">
        {lastCard && `Drew ${TYPE_STYLES[lastCard.type].label}: ${lastCard.name}`}
      </p>

      {phase === 'DRAW' ? (
        <DrawActions
          types={availableTypes(trick, decks)}
          lastType={lastCard?.type}
          points={points}
          onDraw={draw}
          onStop={stopAndAttempt}
        />
      ) : (
        // Placeholder: the attempt, result and game over screens replace this
        <p className="py-3 text-center">
          Attempts left: {attemptsRemaining}. Points at stake: {points}. Scoring isn&apos;t built yet.
        </p>
      )}
    </main>
  );
}
