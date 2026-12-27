import { useEffect, useRef } from 'react';
import { joinNames } from './joinNames';
import UndoButton from './UndoButton';
import { useDoubleTapGuard } from './useDoubleTapGuard';

interface Props {
  /** Who reached the goal. */
  name: string;
  goal: number;
  /** Who still has a turn in this round. */
  stillToPlay: string[];
  turnsLeft: number;
  onClose: () => void;
}

/** Announces that the goal was reached, and which turns are left. */
export default function EndgameDialog({ name, goal, stillToPlay, turnsLeft, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const press = useDoubleTapGuard();

  useEffect(() => {
    // React runs effects twice in development, and an open dialog can't be opened again
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="modal" aria-labelledby="endgame-heading" onClose={onClose}>
      <div className="modal-box flex flex-col gap-3 text-center">
        <h2 id="endgame-heading" className="break-words text-2xl font-bold">
          {name} reached the goal of {goal}!
        </h2>
        <p className="break-words">
          {stillToPlay.length > 0
            ? `Still to play this round: ${joinNames(stillToPlay)}.`
            : 'This round is over.'}
        </p>
        <p>Then comes the final round, with one more turn each. The highest score wins.</p>
        <p className="text-lg font-bold">
          {turnsLeft} {turnsLeft === 1 ? 'turn' : 'turns'} left in the game
        </p>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={(event) => press(event, onClose)}
        >
          Got it
        </button>
        {/* The dialog covers the usual one, and the success may have been a slip */}
        <UndoButton />
      </div>
    </dialog>
  );
}
