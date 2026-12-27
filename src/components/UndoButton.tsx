import { useGameStore } from '../../lib/gameState';
import { useDoubleTapGuard } from './useDoubleTapGuard';

/** Takes back the last action. Disabled when there is none, such as after a refresh. */
export default function UndoButton() {
  const canUndo = useGameStore((s) => s.past.length > 0);
  const undo = useGameStore((s) => s.undo);
  const press = useDoubleTapGuard();

  return (
    <button
      type="button"
      className="btn btn-outline btn-sm"
      disabled={!canUndo}
      onClick={(event) => press(event, undo)}
    >
      Undo
    </button>
  );
}
