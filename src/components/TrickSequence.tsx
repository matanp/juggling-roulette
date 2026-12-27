import { RouletteCard, STEP_ORDER } from '../../lib/cards';
import { groupByType } from '../../lib/game';
import { TYPE_STYLES } from './cardTypes';
import { useKeepInView } from './useKeepInView';

/** The trick so far: a column per type, with combo cards stacked under the first card. */
export default function TrickSequence({ trick }: { trick: RouletteCard[] }) {
  const newestId = trick.at(-1)?.id;
  const newestCard = useKeepInView<HTMLLIElement>(newestId);
  const byType = groupByType(trick);

  return (
    <ol aria-label="Trick" className="grid grid-cols-4 items-start gap-2">
      {STEP_ORDER.map((type) => {
        const { label, solid, outline } = TYPE_STYLES[type];
        if (byType[type].length === 0) {
          return (
            <li
              key={type}
              className={`flex min-h-20 items-center justify-center rounded-lg border-2 border-dashed text-xs ${outline}`}
            >
              <span className="opacity-70">{label}</span>
              <span className="sr-only">: no card</span>
            </li>
          );
        }
        return (
          <li key={type} className="min-w-0">
            <ol aria-label={label}>
              {byType[type].map((card, index) => (
                <li
                  key={card.id}
                  ref={card.id === newestId ? newestCard : undefined}
                  className={`flex flex-col rounded-lg border-2 px-0.5 py-1 text-center text-xs ${solid} ${
                    index === 0 ? 'min-h-20' : '-mt-1.5'
                  }`}
                >
                  {index === 0 && <span className="opacity-90">{label}</span>}
                  <span className="my-auto hyphens-auto break-words font-semibold leading-tight">
                    {card.name}
                  </span>
                  {card.combo && <span>+ combo</span>}
                </li>
              ))}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}
