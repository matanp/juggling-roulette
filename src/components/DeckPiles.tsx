import { STEP_ORDER } from '../../lib/cards';
import { Decks } from '../../lib/game';
import { TYPE_STYLES } from './cardTypes';

/** One small pile per card type, drawn as a dashed outline when empty. It is empty only when its discard has run out too. */
export default function DeckPiles({ decks }: { decks: Decks }) {
  return (
    <ul aria-label="Card piles" className="grid grid-cols-4 gap-2">
      {STEP_ORDER.map((type) => {
        const { label, solid, outline } = TYPE_STYLES[type];
        const isEmpty = decks[type].draw.length + decks[type].discard.length === 0;
        return (
          <li
            key={type}
            className={`rounded border py-0.5 text-center text-xs font-semibold ${
              isEmpty ? `border-dashed ${outline}` : `border-b-4 border-r-4 ${solid}`
            }`}
          >
            {label}
            {isEmpty && <span className="sr-only"> (empty)</span>}
          </li>
        );
      })}
    </ul>
  );
}
