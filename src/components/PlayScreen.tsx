'use client';

import { availableTypes, calculateScore, turnsLeftInGame } from '../../lib/game';
import { useGameStore } from '../../lib/gameState';
import AttemptActions from './AttemptActions';
import { TYPE_STYLES } from './cardTypes';
import DeckPiles from './DeckPiles';
import DrawActions from './DrawActions';
import ResultActions from './ResultActions';
import Scoreboard from './Scoreboard';
import TrickSequence from './TrickSequence';
import UndoButton from './UndoButton';

/** A game in progress. Only the trick scrolls, so the scores and the buttons stay in place. */
export default function PlayScreen() {
  const { phase, players, currentPlayerId, goal, decks, trick, attemptsRemaining } = useGameStore();
  const { turnOrder, endgame, lastResult } = useGameStore();
  const { draw, stopAndAttempt, resolveAttempt, nextTurn, resetGame } = useGameStore();
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? '';
  const currentName = nameOf(currentPlayerId);
  const stillToPlay = turnOrder.slice(turnOrder.indexOf(currentPlayerId) + 1);
  const turnsLeft = turnsLeftInGame(endgame, turnOrder, currentPlayerId);
  const lastCard = trick.at(-1);
  const points = calculateScore(trick.length);
  const result = phase === 'RESULT' ? lastResult : null;
  const resultText =
    result && `${currentName} scores ${result.points} ${result.points === 1 ? 'point' : 'points'}`;

  function endGame() {
    if (window.confirm('End this game and return to setup? The scores will be lost.')) resetGame();
  }

  return (
    <main className="mx-auto flex h-dvh w-full max-w-md flex-col gap-2 p-3">
      <div className="relative">
        <Scoreboard players={players} currentPlayerId={currentPlayerId} goal={goal} />
        <div className="absolute right-0 top-0 flex gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={endGame}>
            End game
          </button>
          <UndoButton />
        </div>
      </div>

      <h1
        className={`break-words rounded-lg text-center text-xl font-bold leading-tight ${
          result === null ? '' : `py-1 ${result.success ? 'bg-success text-success-content' : 'bg-base-300'}`
        }`}
      >
        {resultText ?? `${currentName}'s turn`}
      </h1>
      {endgame !== null && result === null && (
        <p className="text-center text-sm font-semibold">
          {endgame.stage === 'FINISHING_ROUND'
            ? 'Goal reached. One final round comes after this one.'
            : `Final round: ${turnsLeft === 0 ? 'the last turn' : `${turnsLeft} more after this turn`}`}
        </p>
      )}

      <DeckPiles decks={decks} />

      {/* The minimum height keeps the trick usable on a very short screen, where the page scrolls */}
      <div className="min-h-32 flex-1 overflow-y-auto">
        <TrickSequence trick={trick} />
      </div>
      <p role="status" className="sr-only">
        {resultText ?? (lastCard && `Drew ${TYPE_STYLES[lastCard.type].label}: ${lastCard.name}`)}
      </p>

      {phase === 'DRAW' && (
        <DrawActions
          types={availableTypes(trick, decks)}
          lastType={lastCard?.type}
          points={points}
          onDraw={draw}
          onStop={stopAndAttempt}
        />
      )}
      {phase === 'ATTEMPT' && (
        <AttemptActions
          attemptsRemaining={attemptsRemaining}
          points={points}
          onResolve={resolveAttempt}
        />
      )}
      {phase === 'RESULT' && (
        <ResultActions
          name={currentName}
          goal={goal}
          reachedGoal={
            endgame?.stage === 'FINISHING_ROUND' && endgame.triggeredBy === currentPlayerId
          }
          stillToPlay={stillToPlay.map(nameOf)}
          nextName={turnsLeft === 0 ? undefined : nameOf(stillToPlay[0] ?? turnOrder[0])}
          turnsLeft={turnsLeft}
          onNext={nextTurn}
        />
      )}
    </main>
  );
}
