import { useEffect, useState } from 'react';
import { useDoubleTapGuard } from './useDoubleTapGuard';

/** How long a result stays up if nobody taps. */
const COUNTDOWN_SECONDS = 10;

interface Props {
  /** Who plays next, or undefined when the game is over. */
  nextName: string | undefined;
  onNext: () => void;
}

/** Moves on when tapped, or by itself after a countdown that lasts only while this is on screen. */
export default function NextTurn({ nextName, onNext }: Props) {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const press = useDoubleTapGuard();

  useEffect(() => {
    const timer = setTimeout(() => {
      if (secondsLeft > 1) setSecondsLeft(secondsLeft - 1);
      else onNext();
    }, 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, onNext]);

  return (
    <div className="flex flex-col gap-2">
      <p className="break-words text-center">
        {nextName === undefined ? 'That was the last turn.' : `${nextName} is next.`}
      </p>
      <button
        type="button"
        className="btn btn-primary btn-lg"
        onClick={(event) => press(event, onNext)}
      >
        {nextName === undefined ? 'Final Scores' : 'Next Turn'} ({secondsLeft})
      </button>
    </div>
  );
}
