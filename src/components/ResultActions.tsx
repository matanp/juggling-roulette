import { useState } from 'react';
import EndgameDialog from './EndgameDialog';
import NextTurn from './NextTurn';

interface Props {
  /** The player whose turn just ended. */
  name: string;
  goal: number;
  /** Whether this turn was the first to reach the goal. */
  reachedGoal: boolean;
  /** Who still has a turn in this round. */
  stillToPlay: string[];
  /** Who plays next, or undefined when the game is over. */
  nextName: string | undefined;
  /** Turns left in the game, or null when nobody has reached the goal. */
  turnsLeft: number | null;
  onNext: () => void;
}

/** The way on from a result. The countdown waits until the end of the game has been explained. */
export default function ResultActions({
  name,
  goal,
  reachedGoal,
  stillToPlay,
  nextName,
  turnsLeft,
  onNext,
}: Props) {
  const [explained, setExplained] = useState(false);

  if (reachedGoal && turnsLeft !== null && !explained) {
    return (
      <EndgameDialog
        name={name}
        goal={goal}
        stillToPlay={stillToPlay}
        turnsLeft={turnsLeft}
        onClose={() => setExplained(true)}
      />
    );
  }
  return <NextTurn nextName={nextName} onNext={onNext} />;
}
