import { Player } from '../../lib/game';
import { useKeepInView } from './useKeepInView';

interface Props {
  players: Player[];
  currentPlayerId: string;
  goal: number;
}

/** Every player's score in turn order, with the current player highlighted. */
export default function Scoreboard({ players, currentPlayerId, goal }: Props) {
  const currentRow = useKeepInView<HTMLLIElement>(currentPlayerId);

  return (
    <section aria-label="Scoreboard" className="flex flex-col gap-1">
      <p className="flex h-8 items-center gap-1 text-sm">
        Goal <strong>{goal}</strong>
      </p>
      <ol className="grid max-h-[35dvh] grid-cols-2 gap-1 overflow-y-auto">
        {players.map((player) => {
          const isCurrent = player.id === currentPlayerId;
          return (
            <li
              key={player.id}
              ref={isCurrent ? currentRow : undefined}
              aria-current={isCurrent || undefined}
              className={`flex items-center gap-2 rounded-lg border-2 px-2 py-0.5 text-sm leading-tight ${
                isCurrent ? 'border-primary bg-primary/20 font-semibold' : 'border-transparent bg-base-200'
              }`}
            >
              <span className={`min-w-0 flex-1 break-words ${isCurrent ? '' : 'opacity-70'}`}>
                {player.name}
              </span>
              <span className="font-bold tabular-nums">{player.score}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
