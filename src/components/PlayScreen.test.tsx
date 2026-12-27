/**
 * Renders the play screen to HTML after driving the real store, with fixed cards.
 */

import { Children, isValidElement, ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardType, RouletteCard } from '../../lib/cards';
import { useGameStore } from '../../lib/gameState';
import Home from '../app/page';
import AttemptActions from './AttemptActions';
import DrawActions from './DrawActions';
import EndgameDialog from './EndgameDialog';
import GameOverScreen from './GameOverScreen';
import NextTurn from './NextTurn';
import PlayScreen from './PlayScreen';
import ResultActions from './ResultActions';
import SetupScreen from './SetupScreen';
import UndoButton from './UndoButton';

// Node has no usable localStorage, and the store looks it up as it is imported
vi.hoisted(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
});

// Rendering to HTML never runs effects, so keep them for a test to run
const effects = vi.hoisted(() => [] as (() => void)[]);
// Nor does it render again, so a test can hold a component's state and effects between renders
interface HeldEffect {
  deps?: unknown[];
  cleanup?: void | (() => void);
}
const held = vi.hoisted(() => ({
  state: null as unknown[] | null,
  next: 0,
  effects: [] as HeldEffect[],
  nextEffect: 0,
}));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return {
    ...react,
    useEffect: (effect: () => void | (() => void), deps?: unknown[]) => {
      if (held.state === null) return void effects.push(effect);
      // As in React: only when a dependency changed, and after the last run's cleanup
      const index = held.nextEffect++;
      const last = held.effects[index];
      if (last && deps?.every((dep, i) => Object.is(dep, last.deps?.[i]))) return;
      const current: HeldEffect = (held.effects[index] = { deps });
      effects.push(() => {
        last?.cleanup?.();
        current.cleanup = effect();
      });
    },
    useState: (initial: unknown) => {
      const { state } = held;
      if (state === null) return react.useState(initial);
      const index = held.next++;
      if (index === state.length) state.push(initial);
      return [state[index], (value: unknown) => void (state[index] = value)];
    },
  };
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

function html(screen = <PlayScreen />) {
  // Rendering to HTML reads the store's initial state, so copy the current one into it
  Object.assign(useGameStore.getInitialState(), useGameStore.getState());
  return renderToStaticMarkup(screen);
}

const text = (markup: string) => markup.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&');

/** Labels of the buttons that play the turn. */
const turnButtons = () =>
  Array.from(html().matchAll(/<button.*?<\/button>/g), ([button]) => text(button)).filter(
    (label) => label !== 'End game' && label !== 'Undo',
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

  it('give way to the attempt buttons, and the scores and trick stay', () => {
    start(['Ana', 'Ben'], ONE_OF_EACH);
    draw('TRICK');
    useGameStore.getState().stopAndAttempt();
    expect(turnButtons()).toEqual(['Failure', 'Success']);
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

/** Renders a component again and again, keeping its state. `effects` then holds what that render must run. */
function rerenderer(render: () => ReactNode) {
  held.state = [];
  held.effects = [];
  return () => {
    effects.length = 0;
    held.next = 0;
    held.nextEffect = 0;
    return elementsOf(render);
  };
}

afterEach(() => {
  held.state = null;
});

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

  it('scores the attempt in the store and moves to the next player', () => {
    start(['Ana', 'Ben'], ONE_OF_EACH);
    draw('TRICK', 'STYLE');
    useGameStore.getState().stopAndAttempt();
    const propsOf = (type: unknown) =>
      elementsOf(() => PlayScreen()).find((element) => element.type === type)!.props;
    propsOf(AttemptActions).onResolve(false);
    expect(useGameStore.getState()).toMatchObject({ phase: 'ATTEMPT', attemptsRemaining: 1 });
    propsOf(AttemptActions).onResolve(true);
    expect(useGameStore.getState()).toMatchObject({ phase: 'RESULT', lastResult: { points: 2 } });
    propsOf(ResultActions).onNext();
    expect(useGameStore.getState()).toMatchObject({ phase: 'DRAW', currentPlayerId: 'player-2' });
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

/** Plays one-card turns, one for each result given. */
function playTurns(...results: boolean[]) {
  for (const success of results) {
    draw('TRICK');
    useGameStore.getState().stopAndAttempt();
    useGameStore.getState().resolveAttempt(success);
    useGameStore.getState().nextTurn();
  }
}

/** Plays a one-card turn, and stops at its result. */
function playToResult(success: boolean) {
  playTurns(success);
  useGameStore.getState().undo();
}

const setGoal = (goal: number) => useGameStore.setState({ goal });

describe('attempt', () => {
  it('counts down the attempts, and the points stay the same', () => {
    start(['Ana'], ONE_OF_EACH);
    draw('TRICK', 'STYLE');
    useGameStore.getState().stopAndAttempt();
    expect(text(html())).toContain('2 attempts left for 2 points');
    useGameStore.getState().resolveAttempt(false);
    expect(text(html())).toContain('1 attempt left for 2 points');
  });

  it('ignores the tap that drew the last card, and the second tap of a double tap', () => {
    const onResolve = vi.fn();
    effects.length = 0;
    const [failure, success] = elementsOf(() =>
      AttemptActions({ attemptsRemaining: 4, points: 4, onResolve }),
    ).filter((element) => element.type === 'button');
    effects.forEach((effect) => effect());
    const shownAt = performance.now();
    failure.props.onClick({ timeStamp: shownAt + 100 });
    success.props.onClick({ timeStamp: shownAt + 200 });
    expect(onResolve).not.toHaveBeenCalled();
    failure.props.onClick({ timeStamp: shownAt + 1000 });
    failure.props.onClick({ timeStamp: shownAt + 1200 });
    expect(onResolve.mock.calls).toEqual([[false]]);
    success.props.onClick({ timeStamp: shownAt + 2000 });
    expect(onResolve.mock.calls).toEqual([[false], [true]]);
  });
});

describe('result', () => {
  it('shows the points, who is next and the trick', () => {
    start(['Ana', 'Ben'], ONE_OF_EACH);
    playToResult(true);
    expect(text(html())).toContain('Ana scores 1 point');
    expect(text(html())).toContain('Ben is next.');
    expect(html()).toMatch(/<ol aria-label="Trick"><li[^>]*>.*tee/);
    expect(turnButtons()).toEqual(['Next Turn (10)']);
  });

  it('shows 0 points after a failure', () => {
    start(['Ana'], ONE_OF_EACH);
    playToResult(false);
    expect(text(html())).toContain('Ana scores 0 points');
    expect(text(html())).toContain('Ana is next.');
  });
});

describe('next turn', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** Renders the button and starts its countdown. */
  function showNextTurn(onNext: () => void) {
    effects.length = 0;
    const [button] = elementsOf(() => NextTurn({ nextName: 'Ben', onNext })).filter(
      (element) => element.type === 'button',
    );
    const cleanups = effects.map((effect) => effect() as (() => void) | undefined);
    return { button, stop: () => cleanups.forEach((cleanup) => cleanup?.()) };
  }

  it('counts down, then moves on once', () => {
    const onNext = vi.fn();
    const render = rerenderer(() => NextTurn({ nextName: 'Ben', onNext }));
    for (let seconds = 10; seconds > 0; seconds--) {
      const button = render().find((element) => element.type === 'button')!;
      expect(renderToStaticMarkup(button)).toContain(`Next Turn (${seconds})`);
      expect(onNext).not.toHaveBeenCalled();
      effects.forEach((effect) => effect());
      vi.advanceTimersByTime(1000);
    }
    vi.advanceTimersByTime(60_000);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('leaves no timer behind once it is off screen', () => {
    const { stop } = showNextTurn(vi.fn());
    expect(vi.getTimerCount()).toBe(1);
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ignores the second tap of a double tap', () => {
    const onNext = vi.fn();
    const { button } = showNextTurn(onNext);
    const shownAt = performance.now();
    button.props.onClick({ timeStamp: shownAt + 100 });
    expect(onNext).not.toHaveBeenCalled();
    button.props.onClick({ timeStamp: shownAt + 1000 });
    button.props.onClick({ timeStamp: shownAt + 1100 });
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe('reaching the goal', () => {
  it('says who still plays this round and how many turns are left, before the countdown', () => {
    start(['Ana', 'Ben', 'Cleo'], ONE_OF_EACH);
    setGoal(1);
    playToResult(true);
    const shown = text(html());
    expect(shown).toContain('Ana reached the goal of 1!');
    expect(shown).toContain('Still to play this round: Ben and Cleo.');
    expect(shown).toContain('5 turns left in the game');
    expect(turnButtons()).toEqual(['Got it']);
    // One in the dialog, which covers the other
    expect(html().match(/>Undo</g)).toHaveLength(2);
  });

  it('says the round is over when the last player reached it', () => {
    start(['Ana', 'Ben', 'Cleo'], ONE_OF_EACH);
    setGoal(1);
    playTurns(false, false);
    playToResult(true);
    const shown = text(html());
    expect(shown).toContain('Cleo reached the goal of 1!');
    expect(shown).toContain('This round is over.');
    expect(shown).toContain('3 turns left in the game');
  });

  it('is announced once, and the turns left stay on screen', () => {
    start(['Ana', 'Ben'], ONE_OF_EACH);
    setGoal(1);
    playTurns(true);
    expect(text(html())).toContain('One final round comes after this one.');
    playToResult(true);
    expect(text(html())).not.toContain('reached the goal of');
    expect(text(html())).not.toContain('One final round');
    useGameStore.getState().nextTurn();
    expect(text(html())).toContain('Final round: 1 more after this turn');
    playTurns(true);
    expect(text(html())).toContain('Final round: the last turn');
    playToResult(true);
    expect(turnButtons()).toEqual(['Final Scores (10)']);
  });

  it('opens over the screen, and also closes with Escape', () => {
    const onClose = vi.fn();
    effects.length = 0;
    const dialog = elementsOf(() =>
      EndgameDialog({ name: 'Ana', goal: 1, stillToPlay: [], turnsLeft: 1, onClose }),
    ).find((element) => element.type === 'dialog')!;
    const showModal = vi.fn();
    dialog.props.ref.current = { open: false, showModal };
    effects.forEach((effect) => effect());
    expect(showModal).toHaveBeenCalledTimes(1);
    // The browser closes the dialog on Escape, then calls this
    dialog.props.onClose();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('gives way to the next turn once closed', () => {
    const onNext = vi.fn();
    const render = rerenderer(() =>
      ResultActions({
        name: 'Ana',
        goal: 1,
        reachedGoal: true,
        stillToPlay: [],
        nextName: 'Ana',
        turnsLeft: 1,
        onNext,
      }),
    );
    const [dialog] = render();
    expect(dialog.type).toBe(EndgameDialog);
    dialog.props.onClose();
    const after = render();
    expect(after.map((element) => element.type)).toEqual([NextTurn]);
    expect(after[0].props.onNext).toBe(onNext);
  });

  it('closes on a tap, but not on the double tap that opened it', () => {
    const onClose = vi.fn();
    effects.length = 0;
    const button = elementsOf(() =>
      EndgameDialog({ name: 'Ana', goal: 1, stillToPlay: [], turnsLeft: 1, onClose }),
    ).find((element) => element.type === 'button')!;
    effects.forEach((effect) => effect());
    const shownAt = performance.now();
    button.props.onClick({ timeStamp: shownAt + 100 });
    expect(onClose).not.toHaveBeenCalled();
    button.props.onClick({ timeStamp: shownAt + 1000 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('undo button', () => {
  const undoButton = () => elementsOf(() => UndoButton())[0];

  it('is on screen in every phase of a game', () => {
    start(['Ana'], ONE_OF_EACH);
    setGoal(1);
    expect(html()).toContain('>Undo<');
    draw('TRICK');
    useGameStore.getState().stopAndAttempt();
    expect(html()).toContain('>Undo<');
    useGameStore.getState().resolveAttempt(false);
    expect(html()).toContain('>Undo<');
    expect(html(<GameOverScreen />)).toContain('>Undo<');
  });

  it('is disabled without history, and takes back one action per double tap', () => {
    start(['Ana'], ONE_OF_EACH);
    expect(undoButton().props.disabled).toBe(true);
    draw('TRICK', 'STYLE');
    const button = undoButton();
    expect(button.props.disabled).toBe(false);
    button.props.onClick({ timeStamp: 1000 });
    button.props.onClick({ timeStamp: 1200 });
    expect(useGameStore.getState().trick.map((card) => card.name)).toEqual(['tee']);
  });
});

describe('game over', () => {
  function finish(...finalRound: boolean[]) {
    start(['Ana', 'Ben', 'Cleo'], ONE_OF_EACH);
    setGoal(1);
    playTurns(false, false, true, ...finalRound);
    expect(useGameStore.getState().phase).toBe('GAME_OVER');
  }

  it('names the winner, and lists the scores from high to low', () => {
    finish(false, true, true);
    const markup = html(<GameOverScreen />);
    expect(text(markup)).toContain('Cleo wins!');
    const rows = Array.from(markup.matchAll(/<li.*?<\/li>/g), ([row]) => text(row));
    expect(rows).toEqual(['CleoWinner2', 'Ben1', 'Ana0']);
  });

  it('names every winner on a tie', () => {
    finish(true, true, false);
    expect(text(html(<GameOverScreen />))).toContain('Ana, Ben, and Cleo share the win!');
  });

  it('starts again from setup, but not on the double tap that ended the game', () => {
    finish(false, false, false);
    effects.length = 0;
    const newGame = elementsOf(() => GameOverScreen()).find(
      (element) => element.props.children === 'New game',
    )!;
    effects.forEach((effect) => effect());
    const shownAt = performance.now();
    newGame.props.onClick({ timeStamp: shownAt + 100 });
    expect(useGameStore.getState().phase).toBe('GAME_OVER');
    newGame.props.onClick({ timeStamp: shownAt + 1000 });
    expect(useGameStore.getState().phase).toBe('SETUP');
  });
});

describe('page', () => {
  it('shows the screen for the phase', () => {
    const screen = () => {
      held.state = [true]; // The saved game has loaded
      held.next = 0;
      return elementsOf(() => Home())[0].type;
    };
    useGameStore.getState().resetGame();
    expect(screen()).toBe(SetupScreen);
    start(['Ana'], ONE_OF_EACH);
    setGoal(1);
    expect(screen()).toBe(PlayScreen);
    playTurns(true, false);
    expect(screen()).toBe(GameOverScreen);
  });
});
