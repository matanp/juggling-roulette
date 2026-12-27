/**
 * Renders the play screen to HTML after driving the real store, with fixed cards.
 */

import { Children, isValidElement, ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CardType, RouletteCard } from '../../lib/cards';
import { useGameStore } from '../../lib/gameState';
import DrawActions from './DrawActions';
import PlayScreen from './PlayScreen';

// Node has no usable localStorage, and the store looks it up as it is imported
vi.hoisted(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
});

// Rendering to HTML never runs effects, so keep them for a test to run
const effects = vi.hoisted(() => [] as (() => void)[]);
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useEffect: (effect: () => void) => void effects.push(effect),
}));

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

afterEach(() => {
  // Not unstubAllGlobals(): the store still needs its localStorage
  Reflect.deleteProperty(globalThis, 'window');
});

describe('drawing buttons', () => {
  it('offers only a Trick card first, with nothing to stop yet', () => {
    start(['Ana'], ONE_OF_EACH);
    expect(turnButtons()).toEqual(['Draw Trick']);
  });

  it('offers the next type and the points at stake after each card', () => {
    start(['Ana'], ONE_OF_EACH);
    draw('TRICK');
    expect(turnButtons()).toEqual(['Stop & Attempt for 1 point', 'Draw Style']);
    draw('STYLE');
    expect(turnButtons()).toEqual(['Stop & Attempt for 2 points', 'Draw Finish']);
    draw('FINISH');
    expect(turnButtons()).toEqual(['Stop & Attempt for 3 points', 'Draw Weird']);
  });

  it('also offers the same type again, only straight after a combo card', () => {
    start(['Ana'], [...pile('TRICK', 't1+', 't2'), ...pile('STYLE', 's1')]);
    draw('TRICK');
    expect(turnButtons()).toEqual(['Stop & Attempt for 1 point', 'Draw another Trick', 'Draw Style']);
    draw('TRICK');
    expect(turnButtons()).toEqual(['Stop & Attempt for 2 points', 'Draw Style']);
  });

  it('leaves out a type that has run out', () => {
    start(['Ana'], [...pile('TRICK', 't1+'), ...pile('STYLE', 's1')]);
    draw('TRICK');
    expect(turnButtons()).toEqual(['Stop & Attempt for 1 point', 'Draw Style']);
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

// React types props as unknown; the tests know which handlers they call
type AnyElement = ReactElement<any>;

/** Every element a component returns, so that a test can use its handlers without a DOM. */
function elementsOf(render: () => ReactNode): AnyElement[] {
  let output: ReactNode;
  function Capture() {
    output = render();
    return null;
  }
  Object.assign(useGameStore.getInitialState(), useGameStore.getState());
  renderToStaticMarkup(<Capture />);
  const walk = (node: ReactNode): AnyElement[] =>
    Children.toArray(node).flatMap((child) =>
      isValidElement<{ children?: ReactNode }>(child) ? [child, ...walk(child.props.children)] : [],
    );
  return walk(output);
}

describe('pressing the buttons', () => {
  const buttons = (onDraw: (type: CardType) => void, onStop: () => void) =>
    elementsOf(() =>
      DrawActions({ types: ['TRICK', 'STYLE'], lastType: 'TRICK', points: 1, onDraw, onStop }),
    ).filter((element) => element.type === 'button');

  it('draws the type on the button, or stops', () => {
    const onDraw = vi.fn();
    const onStop = vi.fn();
    const [stop, drawTrick, drawStyle] = buttons(onDraw, onStop);
    drawTrick.props.onClick({ timeStamp: 1000 });
    expect(onDraw.mock.calls).toEqual([['TRICK']]);
    drawStyle.props.onClick({ timeStamp: 2000 });
    expect(onDraw.mock.calls).toEqual([['TRICK'], ['STYLE']]);
    expect(onStop).not.toHaveBeenCalled();
    stop.props.onClick({ timeStamp: 3000 });
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('ignores the second tap of a double tap, on any of the buttons', () => {
    const onDraw = vi.fn();
    const onStop = vi.fn();
    const [stop, drawTrick, drawStyle] = buttons(onDraw, onStop);
    drawTrick.props.onClick({ timeStamp: 1000 });
    drawStyle.props.onClick({ timeStamp: 1150 });
    stop.props.onClick({ timeStamp: 1300 });
    expect(onDraw.mock.calls).toEqual([['TRICK']]);
    expect(onStop).not.toHaveBeenCalled();
  });

  it('ignores the second tap of the double tap that brought the buttons on screen', () => {
    const onDraw = vi.fn();
    effects.length = 0;
    const [, drawTrick] = buttons(onDraw, vi.fn());
    effects.forEach((effect) => effect());
    const shownAt = performance.now();
    drawTrick.props.onClick({ timeStamp: shownAt + 100 });
    expect(onDraw).not.toHaveBeenCalled();
    drawTrick.props.onClick({ timeStamp: shownAt + 500 });
    expect(onDraw).toHaveBeenCalledTimes(1);
  });

  it('builds the trick in the store and moves to the attempt', () => {
    start(['Ana'], ONE_OF_EACH);
    const actions = () =>
      elementsOf(() => PlayScreen()).find((element) => element.type === DrawActions)!.props;
    actions().onDraw('TRICK');
    actions().onDraw('STYLE');
    expect(useGameStore.getState().trick.map((card) => card.name)).toEqual(['tee', 'ess']);
    actions().onStop();
    expect(useGameStore.getState()).toMatchObject({ phase: 'ATTEMPT', attemptsRemaining: 2 });
  });

  it('ends the game only after a yes', () => {
    start(['Ana'], ONE_OF_EACH);
    const confirm = vi.fn(() => false);
    vi.stubGlobal('window', { confirm });
    const endGame = elementsOf(() => PlayScreen()).find(
      (element) => element.props.children === 'End game',
    )!;
    endGame.props.onClick();
    expect(useGameStore.getState().phase).toBe('DRAW');
    confirm.mockReturnValue(true);
    endGame.props.onClick();
    expect(useGameStore.getState().phase).toBe('SETUP');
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
