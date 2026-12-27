import { CardType } from '../../lib/cards';
import { TYPE_STYLES } from './cardTypes';
import { useDoubleTapGuard } from './useDoubleTapGuard';

interface Props {
  /** What can be drawn now, from availableTypes(). */
  types: CardType[];
  /** The type of the last card drawn, or undefined before the first draw. */
  lastType: CardType | undefined;
  /** Points for landing the trick as it stands. */
  points: number;
  onDraw: (type: CardType) => void;
  onStop: () => void;
}

export default function DrawActions({ types, lastType, points, onDraw, onStop }: Props) {
  const press = useDoubleTapGuard();

  return (
    <div className="flex flex-col gap-2">
      {/* Its space is kept before the first draw, so that the draw buttons never move */}
      {lastType === undefined ? (
        <div className="h-12" />
      ) : (
        <button type="button" className="btn btn-primary" onClick={(event) => press(event, onStop)}>
          Stop &amp; Attempt for {points} {points === 1 ? 'point' : 'points'}
        </button>
      )}
      <div className="flex gap-2">
        {types.map((type) => (
          <button
            key={type}
            type="button"
            className={`btn min-w-0 flex-1 px-2 ${TYPE_STYLES[type].solid} ${TYPE_STYLES[type].hover}`}
            onClick={(event) => press(event, () => onDraw(type))}
          >
            {type === lastType ? 'Draw another' : 'Draw'} {TYPE_STYLES[type].label}
          </button>
        ))}
      </div>
    </div>
  );
}
