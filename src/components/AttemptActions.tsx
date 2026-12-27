import { useDoubleTapGuard } from './useDoubleTapGuard';

interface Props {
  attemptsRemaining: number;
  /** Points for landing the trick. */
  points: number;
  onResolve: (success: boolean) => void;
}

export default function AttemptActions({ attemptsRemaining, points, onResolve }: Props) {
  const press = useDoubleTapGuard();

  return (
    <div className="flex flex-col gap-2">
      <p role="status" className="text-center">
        <strong>
          {attemptsRemaining} {attemptsRemaining === 1 ? 'attempt' : 'attempts'} left
        </strong>{' '}
        for {points} {points === 1 ? 'point' : 'points'}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-error btn-lg min-w-0 flex-1 px-2"
          onClick={(event) => press(event, () => onResolve(false))}
        >
          Failure
        </button>
        <button
          type="button"
          className="btn btn-success btn-lg min-w-0 flex-1 px-2"
          onClick={(event) => press(event, () => onResolve(true))}
        >
          Success
        </button>
      </div>
    </div>
  );
}
