/**
 * Renders the play screen to HTML after driving the real store, with fixed cards.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CardType, RouletteCard } from '../../lib/cards';
import { useGameStore } from '../../lib/gameState';
import PlayScreen from './PlayScreen';

// Node has no usable localStorage, and the store looks it up as it is imported
vi.hoisted(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
});

/** One type's cards, drawn in this order. A trailing "+" marks a combo card. */
function pile(type: CardType, ...names: string[]): RouletteCard[] {
  return names.map((name) => ({ id: name, name, type, combo: name.endsWith('+') }));
}

function start(players: string[], cards: RouletteCard[]) {
  useGameStore.getState().startGame(players, 25, cards);
  const inOrder = (type: CardType) => ({
    // Cards are drawn from the end of the pile
    draw: cards.filter((card) => card.type === type).reverse(),
    discard: [],
  });
  useGameStore.setState({
    decks: {
      TRICK: inOrder('TRICK'),
      STYLE: inOrder('STYLE'),
      FINISH: inOrder('FINISH'),
      WEIRD: inOrder('WEIRD'),
    },
  });
}

const draw = (...types: CardType[]) =>
  types.forEach((type) => useGameStore.getState().draw(type));

function html() {
  // Rendering to HTML reads the store's initial state, so copy the current one into it
  Object.assign(useGameStore.getInitialState(), useGameStore.getState());
  return renderToStaticMarkup(<PlayScreen />);
}

const text = (markup: string) => markup.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&');

/** Labels of the buttons that play the turn. */
const turnButtons = () =>
  Array.from(html().matchAll(/<button.*?<\/button>/g), ([button]) => text(button)).filter(
    (label) => label !== 'End game',
  );

const ONE_OF_EACH = [
  ...pile('TRICK', 'tee'),
  ...pile('STYLE', 'ess'),
  ...pile('FINISH', 'eff'),
  ...pile('WEIRD', 'dub'),
];

describe('drawing buttons', () => {
  it('offers only a Trick card first, with nothing to stop yet', () => {
    start(['Ana'], ONE_OF_EACH);
    expect(turnButtons()).toEqual(['Draw Trick']);
  });

  it('offers the next type and the points at stake after each card', () => {
    start(['Ana'], ONE_OF_EACH);
    draw('TRICK');
    expect(turnButtons()).toEqual(['Draw Style', 'Stop & Attempt for 1 point']);
    draw('STYLE');
    expect(turnButtons()).toEqual(['Draw Finish', 'Stop & Attempt for 2 points']);
    draw('FINISH');
    expect(turnButtons()).toEqual(['Draw Weird', 'Stop & Attempt for 3 points']);
  });

  it('also offers the same type again, only straight after a combo card', () => {
    start(['Ana'], [...pile('TRICK', 't1+', 't2'), ...pile('STYLE', 's1')]);
    draw('TRICK');
    expect(turnButtons()).toEqual(['Draw another Trick', 'Draw Style', 'Stop & Attempt for 1 point']);
    draw('TRICK');
    expect(turnButtons()).toEqual(['Draw Style', 'Stop & Attempt for 2 points']);
  });

  it('leaves out a type that has run out', () => {
    start(['Ana'], [...pile('TRICK', 't1+'), ...pile('STYLE', 's1')]);
    draw('TRICK');
    expect(turnButtons()).toEqual(['Draw Style', 'Stop & Attempt for 1 point']);
  });

  it('go away once the attempt starts, and the scores and trick stay', () => {
    start(['Ana', 'Ben'], ONE_OF_EACH);
    draw('TRICK');
    useGameStore.getState().stopAndAttempt();
    expect(turnButtons()).toEqual([]);
    expect(text(html())).toContain('Ben');
    expect(html()).toMatch(/<ol aria-label="Trick"><li[^>]*>.*tee/);
  });
});

describe('trick', () => {
  it('stacks combo cards under their type in the order drawn, and shows the empty slots', () => {
    start(['Ana'], [...pile('TRICK', 't1+', 't2+', 't3'), ...pile('STYLE', 's1')]);
    draw('TRICK', 'TRICK', 'TRICK', 'STYLE');
    const markup = html();
    const trickStack = markup.match(/<ol aria-label="Trick"><li.*?<\/ol>/)![0];
    expect(trickStack.match(/t1\+.*t2\+.*t3/)).not.toBeNull();
    expect(trickStack).not.toContain('s1');
    expect(text(markup)).toContain('Finish: no card');
    expect(text(markup)).toContain('Weird: no card');
    expect(text(markup)).not.toContain('Style: no card');
  });
});

describe('piles', () => {
  it('has one per type, and calls it empty only when its discard is empty too', () => {
    start(['Ana'], ONE_OF_EACH);
    const piles = () =>
      Array.from(
        html().match(/<ul aria-label="Card piles".*?<\/ul>/)![0].matchAll(/<li.*?<\/li>/g),
        ([pileItem]) => text(pileItem),
      );
    expect(piles()).toEqual(['Trick', 'Style', 'Finish', 'Weird']);
    draw('TRICK');
    expect(piles()).toEqual(['Trick (empty)', 'Style', 'Finish', 'Weird']);

    const { stopAndAttempt, resolveAttempt, nextTurn } = useGameStore.getState();
    stopAndAttempt();
    resolveAttempt(false);
    nextTurn();
    expect(useGameStore.getState().decks.TRICK.draw).toEqual([]);
    expect(piles()).toEqual(['Trick', 'Style', 'Finish', 'Weird']);
  });
});

describe('scoreboard', () => {
  it('shows every player, the goal, and who is playing', () => {
    start(['Ana', 'Ben', 'Cleo'], ONE_OF_EACH);
    useGameStore.setState((s) => ({
      currentPlayerId: s.players[1].id,
      players: s.players.map((p, i) => ({ ...p, score: i * 7 })),
    }));
    const markup = html();
    const rows = Array.from(
      markup.match(/<section aria-label="Scoreboard".*?<\/section>/)![0].matchAll(/<li.*?<\/li>/g),
      ([row]) => row,
    );
    expect(rows.map(text)).toEqual(['Ana0', 'Ben7', 'Cleo14']);
    expect(rows.map((row) => row.includes('aria-current="true"'))).toEqual([false, true, false]);
    expect(text(markup)).toContain('Goal 25');
  });
});
