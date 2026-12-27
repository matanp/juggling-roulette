'use client';

import { FormEvent, useRef, useState } from 'react';
import { getCards } from '../../lib/cards';
import { useGameStore } from '../../lib/gameState';
import {
  cleanName,
  GOAL_PRESETS,
  isNameTaken,
  MAX_GOAL,
  MAX_NAME_LENGTH,
  parseGoal,
} from '../../lib/setup';

export default function SetupScreen() {
  const startGame = useGameStore((s) => s.startGame);
  const [players, setPlayers] = useState<string[]>([]);
  const [nameText, setNameText] = useState('');
  const [goalChoice, setGoalChoice] = useState<number | 'custom'>(100);
  const [customGoalText, setCustomGoalText] = useState('');
  const nameInput = useRef<HTMLInputElement>(null);

  const typedName = cleanName(nameText);
  const nameTaken = isNameTaken(typedName, players);
  const goal = goalChoice === 'custom' ? parseGoal(customGoalText) : goalChoice;

  // What still stops the game from starting, if anything
  let blocker: string | null = null;
  if (nameTaken) blocker = 'Change or clear the name first.';
  else if (typedName !== '') blocker = `Add ${typedName} or clear the name first.`;
  else if (players.length === 0) blocker = 'Add at least one player.';
  else if (goal === null) blocker = `Enter a goal from 1 to ${MAX_GOAL}.`;

  function addPlayer(event: FormEvent) {
    event.preventDefault();
    // Keep the phone keyboard open for the next name
    nameInput.current?.focus();
    if (typedName === '' || nameTaken) return;
    setPlayers([...players, typedName]);
    setNameText('');
  }

  function start() {
    if (blocker !== null || goal === null) return;
    startGame(players, goal, getCards());
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-8 p-4 pb-8">
      <h1 className="pt-4 text-center text-3xl font-bold">Juggling Roulette</h1>

      <section aria-labelledby="players-heading" className="flex flex-col gap-3">
        <h2 id="players-heading" className="text-xl font-semibold">
          Players
        </h2>
        <form onSubmit={addPlayer} className="flex gap-2">
          <input
            ref={nameInput}
            type="text"
            className="input input-bordered min-w-0 flex-1"
            aria-label="Player name"
            aria-describedby="name-error"
            aria-invalid={nameTaken}
            placeholder="Player name"
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="done"
            maxLength={MAX_NAME_LENGTH}
            value={nameText}
            onChange={(e) => setNameText(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-neutral"
            disabled={typedName === '' || nameTaken}
          >
            Add player
          </button>
        </form>
        <p id="name-error" role="status" className="text-sm text-error empty:hidden">
          {nameTaken && `${typedName} is already playing. Use a different name.`}
        </p>
        {players.length > 0 && (
          <>
            <ol className="flex flex-col gap-2">
              {players.map((name, index) => (
                <li
                  key={name}
                  className="flex items-center gap-3 rounded-lg bg-base-200 py-1 pl-4 pr-1"
                >
                  <span className="opacity-70">{index + 1}</span>
                  <span className="min-w-0 flex-1 break-words font-medium">{name}</span>
                  <button
                    type="button"
                    className="btn btn-square btn-ghost"
                    aria-label={`Remove ${name}`}
                    onClick={() => setPlayers(players.filter((player) => player !== name))}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ol>
            <p className="text-sm opacity-70">Turns go in this order.</p>
          </>
        )}
      </section>

      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="mb-3 text-xl font-semibold">Goal</legend>
        <div className="grid grid-cols-4 gap-2">
          {[...GOAL_PRESETS, 'custom' as const].map((choice) => (
            <input
              key={choice}
              type="radio"
              name="goal"
              className="btn px-1"
              aria-label={choice === 'custom' ? 'Custom' : String(choice)}
              checked={goalChoice === choice}
              onChange={() => setGoalChoice(choice)}
            />
          ))}
        </div>
        {goalChoice === 'custom' && (
          <input
            type="text"
            inputMode="numeric"
            className="input input-bordered w-full"
            aria-label="Custom goal"
            placeholder={`1 to ${MAX_GOAL}`}
            autoComplete="off"
            value={customGoalText}
            onChange={(e) => setCustomGoalText(e.target.value)}
          />
        )}
        <p className="text-sm opacity-70">
          A trick scores one point per card, so {GOAL_PRESETS[0]} makes a short game.
        </p>
      </fieldset>

      <div className="mt-auto flex flex-col gap-2">
        <p role="status" className="min-h-5 break-words text-center text-sm opacity-70">
          {blocker}
        </p>
        <button
          type="button"
          className="btn btn-primary btn-lg w-full"
          disabled={blocker !== null}
          onClick={start}
        >
          Start game
        </button>
      </div>
    </main>
  );
}
