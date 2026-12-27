/**
 * Store tests: these drive the real Zustand store through its actions.
 * Numbers in brackets are the cases in PHASE_1_FINAL.md §10.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardType, RouletteCard, STEP_ORDER } from './cards';
import { Decks, drawableTypes, getWinners } from './game';
import type { GameStateStore } from './gameState';

const STORAGE_KEY = 'juggling-roulette';

// ---- Helpers ----

/** Node has no usable localStorage, and the store looks it up as it is created. */
function stubLocalStorage() {
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  });
}

/** A new copy of the store module, as after a page refresh. localStorage is kept. */
async function loadStore() {
  vi.resetModules();
  return (await import('./gameState')).useGameStore;
}

let store: Awaited<ReturnType<typeof loadStore>>;

/** Everything except the actions and the undo stack. */
function gameData(s: GameStateStore = store.getState()) {
  const { past, ...rest } = s;
  return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function'));
}

function seededRng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cards of one type from their ids. A trailing "+" marks a combo card. */
function cards(type: CardType, ...ids: string[]): RouletteCard[] {
  return ids.map((id) => ({ id, name: id, type, combo: id.endsWith('+') }));
}

/**
 * A fixed catalog, so that no test depends on the real deck. Each type has a combo
 * card, and four TRICK cards mean a reshuffle by the fifth turn at the latest.
 */
const CATALOG: RouletteCard[] = [
  ...cards('TRICK', 't1+', 't2', 't3', 't4'),
  ...cards('STYLE', 's1+', 's2', 's3'),
  ...cards('FINISH', 'f1+', 'f2', 'f3'),
  ...cards('WEIRD', 'w1+', 'w2', 'w3'),
];

/** Start a game whose draw piles come up in exactly the order given. */
function startRigged(
  names: string[],
  goal: number,
  piles: Partial<Record<CardType, string[]>> = {},
) {
  const ordered = {
    TRICK: cards('TRICK', ...(piles.TRICK ?? ['t1', 't2', 't3', 't4', 't5', 't6'])),
    STYLE: cards('STYLE', ...(piles.STYLE ?? ['s1', 's2', 's3', 's4', 's5', 's6'])),
    FINISH: cards('FINISH', ...(piles.FINISH ?? ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'])),
    WEIRD: cards('WEIRD', ...(piles.WEIRD ?? ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'])),
  };
  store.getState().startGame(names, goal, STEP_ORDER.flatMap((type) => ordered[type]));
  const decks = {} as Decks;
  for (const type of STEP_ORDER) {
    // drawCard takes from the end of the pile
    decks[type] = { draw: [...ordered[type]].reverse(), discard: [] };
  }
  store.setState({ decks });
}

const draw = (...types: CardType[]) => types.forEach((type) => store.getState().draw(type));
const attempt = (...results: boolean[]) =>
  results.forEach((success) => store.getState().resolveAttempt(success));
const ids = (list: RouletteCard[]) => list.map((c) => c.id);
const scores = () => store.getState().players.map((p) => p.score);
const currentName = () => {
  const s = store.getState();
  return s.players.find((p) => p.id === s.currentPlayerId)?.name;
};

/** Play a whole one-card turn and move on. */
function playTurn(success: boolean) {
  draw('TRICK');
  store.getState().stopAndAttempt();
  attempt(success);
  store.getState().nextTurn();
}

beforeEach(async () => {
  stubLocalStorage();
  store = await loadStore();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// ---- Tests ----

describe('startGame', () => {
  it('rejects no players, a goal of zero or less, and a catalog without TRICK cards', () => {
    const { startGame } = store.getState();
    expect(() => startGame([], 10, CATALOG)).toThrow();
    expect(() => startGame(['A'], 0, CATALOG)).toThrow();
    expect(() => startGame(['A'], 10, cards('STYLE', 's1'))).toThrow();
    expect(store.getState().phase).toBe('SETUP');
  });

  it('gives each player their own id where crypto.randomUUID is missing, as on plain HTTP', () => {
    vi.stubGlobal('crypto', {});
    store.getState().startGame(['A', 'B', 'C'], 10, CATALOG);
    const { players, turnOrder, currentPlayerId } = store.getState();
    expect(new Set(players.map((p) => p.id)).size).toBe(3);
    expect(turnOrder).toEqual(players.map((p) => p.id));
    expect(currentPlayerId).toBe(turnOrder[0]);
  });
});

describe('drawing', () => {
  it('keeps a drawn card out of both piles until the turn ends (25)', () => {
    startRigged(['A', 'B'], 10);
    draw('TRICK', 'STYLE');

    let { decks, trick } = store.getState();
    expect(ids(trick)).toEqual(['t1', 's1']);
    expect(ids(decks.TRICK.draw)).not.toContain('t1');
    expect(decks.TRICK.discard).toEqual([]);
    expect(decks.STYLE.discard).toEqual([]);

    store.getState().stopAndAttempt();
    attempt(true);
    store.getState().nextTurn();

    ({ decks, trick } = store.getState());
    expect(trick).toEqual([]);
    expect(ids(decks.TRICK.discard)).toEqual(['t1']);
    expect(ids(decks.STYLE.discard)).toEqual(['s1']);
    expect(decks.FINISH.discard).toEqual([]);
    expect(decks.WEIRD.discard).toEqual([]);
  });

  it('never gives the same card twice in one trick (3)', () => {
    startRigged(['A'], 10, { TRICK: ['only+'] });
    draw('TRICK', 'TRICK', 'TRICK');
    expect(ids(store.getState().trick)).toEqual(['only+']);
    expect(store.getState().phase).toBe('DRAW');
  });

  it('empties the discard when it is reshuffled into the draw pile (2)', () => {
    startRigged(['A'], 10, { TRICK: ['t1', 't2'] });
    playTurn(false);
    playTurn(false);
    expect(store.getState().decks.TRICK.draw).toEqual([]);
    expect(ids(store.getState().decks.TRICK.discard)).toEqual(['t1', 't2']);

    draw('TRICK');
    const { decks, trick } = store.getState();
    expect(decks.TRICK.discard).toEqual([]);
    expect(ids([...trick, ...decks.TRICK.draw]).sort()).toEqual(['t1', 't2']);
  });

  it('accepts only TRICK first, and never skips a type or goes back (5, 9)', () => {
    startRigged(['A'], 10);
    draw('STYLE', 'FINISH', 'WEIRD');
    expect(store.getState().trick).toEqual([]);

    draw('TRICK', 'TRICK', 'FINISH', 'WEIRD', 'STYLE', 'WEIRD', 'TRICK', 'FINISH', 'STYLE');
    expect(ids(store.getState().trick)).toEqual(['t1', 's1', 'f1']);
  });

  it('chains five combo cards of one type and scores them all (8)', () => {
    startRigged(['A'], 10, { TRICK: ['a+', 'b+', 'c+', 'd+', 'e', 'f'] });
    draw('TRICK', 'TRICK', 'TRICK', 'TRICK', 'TRICK', 'TRICK');
    expect(ids(store.getState().trick)).toEqual(['a+', 'b+', 'c+', 'd+', 'e']);
    store.getState().stopAndAttempt();
    attempt(true);
    expect(scores()).toEqual([5]);
  });

  it('starts the attempt by itself after a non-combo WEIRD card (12)', () => {
    startRigged(['A'], 10);
    draw('TRICK', 'STYLE', 'FINISH', 'WEIRD');
    expect(store.getState().phase).toBe('ATTEMPT');
    expect(store.getState().attemptsRemaining).toBe(4);
  });

  it('starts the attempt by itself when the only legal type has run out (13)', () => {
    startRigged(['A'], 10, { FINISH: [] });
    draw('TRICK', 'STYLE');
    expect(store.getState().phase).toBe('ATTEMPT');
    expect(store.getState().attemptsRemaining).toBe(2);
  });
});

describe('attempting and scoring', () => {
  beforeEach(() => startRigged(['A', 'B'], 10));

  it('cannot start an attempt before a card is drawn', () => {
    store.getState().stopAndAttempt();
    expect(store.getState().phase).toBe('DRAW');
  });

  it('gives a 3-card trick three attempts, and 3 points if the last one lands (14)', () => {
    draw('TRICK', 'STYLE', 'FINISH');
    store.getState().stopAndAttempt();
    expect(store.getState().attemptsRemaining).toBe(3);

    attempt(false);
    expect(store.getState()).toMatchObject({
      phase: 'ATTEMPT', attemptsRemaining: 2, lastResult: null,
    });
    attempt(false);
    expect(store.getState()).toMatchObject({ phase: 'ATTEMPT', attemptsRemaining: 1 });
    expect(currentName()).toBe('A');

    attempt(true);
    expect(store.getState()).toMatchObject({
      phase: 'RESULT',
      attemptsRemaining: 0,
      lastResult: { cardCount: 3, success: true, points: 3 },
    });
    expect(scores()).toEqual([3, 0]);
  });

  it('scores 0 when all three attempts fail (15)', () => {
    draw('TRICK', 'STYLE', 'FINISH');
    store.getState().stopAndAttempt();
    attempt(false, false, false);
    expect(store.getState()).toMatchObject({
      phase: 'RESULT',
      attemptsRemaining: 0,
      lastResult: { cardCount: 3, success: false, points: 0 },
    });
    expect(scores()).toEqual([0, 0]);
  });

  it('ends a 1-card turn after a single failure (16)', () => {
    draw('TRICK');
    store.getState().stopAndAttempt();
    attempt(false);
    expect(store.getState().phase).toBe('RESULT');
    expect(scores()).toEqual([0, 0]);
  });

  it('drops the remaining attempts on success, and scores only once (17, 18)', () => {
    draw('TRICK', 'STYLE', 'FINISH');
    store.getState().stopAndAttempt();
    attempt(true);
    expect(store.getState()).toMatchObject({ phase: 'RESULT', attemptsRemaining: 0 });

    attempt(true, false);
    expect(scores()).toEqual([3, 0]);
    store.getState().nextTurn();
    store.getState().nextTurn();
    expect(scores()).toEqual([3, 0]);
    expect(currentName()).toBe('B');
  });
});

describe('turn order and endgame', () => {
  /** Play one-card turns until the game ends, and return who played in each round. */
  function playOut(lands: (name: string, round: number) => boolean) {
    const rounds: string[] = [];
    for (let turn = 0; turn < 50 && store.getState().phase !== 'GAME_OVER'; turn++) {
      const { round } = store.getState();
      const name = currentName()!;
      rounds[round - 1] = (rounds[round - 1] ?? '') + name;
      playTurn(lands(name, round));
    }
    expect(store.getState().phase).toBe('GAME_OVER');
    return rounds;
  }

  it('rotates players, and adds a round only when play returns to the first (19)', () => {
    startRigged(['A', 'B', 'C'], 100);
    const seen: string[] = [];
    for (let turn = 0; turn < 7; turn++) {
      seen.push(`${currentName()}${store.getState().round}`);
      playTurn(false);
    }
    expect(seen).toEqual(['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3']);
  });

  it('finishes the round, then plays one final round (20)', () => {
    startRigged(['A', 'B', 'C', 'D'], 1);
    playTurn(false);
    playTurn(true);
    const { players, endgame } = store.getState();
    expect(endgame).toEqual({ triggeredBy: players[1].id, stage: 'FINISHING_ROUND' });

    playTurn(false);
    expect(store.getState().endgame?.stage).toBe('FINISHING_ROUND');
    playTurn(false);
    expect(store.getState().endgame?.stage).toBe('FINAL_ROUND');
    expect(store.getState().round).toBe(2);

    expect(playOut(() => false)[1]).toBe('ABCD');
    expect(store.getState().trick).toEqual([]);
    expect(currentName()).toBe('D');
  });

  it('plays exactly one more round when the last player hits the goal (21)', () => {
    startRigged(['A', 'B', 'C'], 1);
    expect(playOut((name) => name === 'C')).toEqual(['ABC', 'ABC']);
  });

  it('keeps the first trigger when a second player reaches the goal (22)', () => {
    startRigged(['A', 'B', 'C'], 1);
    expect(playOut((name, round) => round === 1 && name !== 'C')).toEqual(['ABC', 'ABC']);
    const { endgame, players } = store.getState();
    expect(endgame?.triggeredBy).toBe(players[0].id);
  });

  it('is not extended by a player passing the goal in the final round (23)', () => {
    startRigged(['A', 'B'], 1);
    expect(playOut((name, round) => name === 'A' || round === 2)).toEqual(['AB', 'AB']);
    expect(scores()).toEqual([2, 1]);
  });

  it('shares the win on a tie (24)', () => {
    startRigged(['A', 'B', 'C'], 1);
    playOut((name) => name !== 'B');
    const { players } = store.getState();
    expect(getWinners(players)).toEqual([players[0].id, players[2].id]);
  });
});

describe('undo', () => {
  it('restores the exact state before every action (26)', () => {
    startRigged(['A', 'B'], 10);
    const s = store.getState();
    const steps = [
      () => s.draw('TRICK'),
      () => s.draw('STYLE'),
      () => s.stopAndAttempt(),
      () => s.resolveAttempt(false),
      () => s.resolveAttempt(true),
      () => s.nextTurn(),
    ];
    const before = steps.map((step) => {
      const data = gameData();
      step();
      expect(gameData()).not.toEqual(data);
      return data;
    });

    for (const data of before.reverse()) {
      store.getState().undo();
      expect(gameData()).toEqual(data);
    }
    expect(store.getState().past).toEqual([]);
  });

  it('takes back the nextTurn that ended the game', () => {
    startRigged(['A'], 1);
    playTurn(true);
    draw('TRICK');
    store.getState().stopAndAttempt();
    attempt(false);
    const before = gameData();
    store.getState().nextTurn();
    expect(store.getState().phase).toBe('GAME_OVER');

    store.getState().undo();
    expect(gameData()).toEqual(before);
  });

  it('takes back a new round, and the success that triggered the endgame', () => {
    startRigged(['A'], 1);
    draw('TRICK');
    store.getState().stopAndAttempt();
    const beforeSuccess = gameData();
    attempt(true);
    const beforeNextTurn = gameData();
    store.getState().nextTurn();
    expect(store.getState()).toMatchObject({ round: 2, endgame: { stage: 'FINAL_ROUND' } });

    store.getState().undo();
    expect(gameData()).toEqual(beforeNextTurn);
    expect(store.getState()).toMatchObject({ round: 1, endgame: { stage: 'FINISHING_ROUND' } });
    store.getState().undo();
    expect(gameData()).toEqual(beforeSuccess);
    expect(store.getState().endgame).toBeNull();
  });

  it('keeps the last 10 actions, and ignored actions do not use one up', () => {
    startRigged(['A'], 100);
    for (let turn = 0; turn < 3; turn++) playTurn(false);
    expect(store.getState().past).toHaveLength(10);

    const { past } = store.getState();
    draw('WEIRD');
    attempt(true);
    store.getState().stopAndAttempt();
    store.getState().nextTurn();
    expect(store.getState().past).toBe(past);
  });
});

describe('persistence', () => {
  it('rehydrates a mid-attempt final round after a refresh, without the undo history (27)', async () => {
    // Every saved field differs from a fresh store's, so losing any of them shows
    startRigged(['A', 'B'], 1);
    playTurn(true);
    playTurn(false);
    draw('TRICK', 'STYLE');
    store.getState().stopAndAttempt();
    attempt(false);
    const before = gameData();
    expect(before).toMatchObject({
      phase: 'ATTEMPT', attemptsRemaining: 1, round: 2, endgame: { stage: 'FINAL_ROUND' },
    });

    store = await loadStore();
    expect(store.getState().phase).toBe('SETUP');
    await store.persist.rehydrate();
    expect(gameData()).toEqual(before);
    expect(store.getState().past).toEqual([]);

    attempt(true);
    expect(scores()).toEqual([3, 0]);
  });

  it('leaves a saved game alone in the browser until the page asks for it', async () => {
    startRigged(['A'], 10);
    vi.stubGlobal('window', globalThis);
    store = await loadStore();
    expect(store.getState().phase).toBe('SETUP');
    await store.persist.rehydrate();
    expect(store.getState().phase).toBe('DRAW');
  });

  it('resetGame goes back to setup and removes the saved game', () => {
    startRigged(['A'], 10);
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    store.getState().resetGame();
    expect(store.getState()).toMatchObject({ phase: 'SETUP', players: [], trick: [], past: [] });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('a full game', () => {
  it.each([1, 2, 3, 4, 5])('keeps every card exactly once, in its own type (4, 10, 11) [seed %i]', (seed) => {
    const byId = (a: RouletteCard, b: RouletteCard) => a.id.localeCompare(b.id);
    const expected = [...CATALOG].sort(byId);

    function checkCards() {
      const { decks, trick } = store.getState();
      const piles = STEP_ORDER.flatMap((type) => {
        const pile = [...decks[type].draw, ...decks[type].discard];
        expect(pile.every((c) => c.type === type)).toBe(true);
        return pile;
      });
      expect([...piles, ...trick].sort(byId)).toEqual(expected);

      const types = trick.map((c) => c.type).filter((type, i, all) => type !== all[i - 1]);
      expect(types).toEqual(STEP_ORDER.slice(0, types.length));
      expect(drawableTypes(trick).length).toBeLessThanOrEqual(2);
    }

    vi.spyOn(Math, 'random').mockImplementation(seededRng(seed));
    const choose = seededRng(seed + 1000);
    const turns: Record<string, number> = {};
    let reshuffles = 0;

    store.getState().startGame(['A', 'B', 'C'], 30, CATALOG);
    checkCards();

    for (let step = 0; step < 5000 && store.getState().phase !== 'GAME_OVER'; step++) {
      const s = store.getState();
      if (s.phase === 'DRAW') {
        const options = drawableTypes(s.trick);
        if (s.trick.length > 0 && choose() < 0.2) s.stopAndAttempt();
        else s.draw(options[Math.floor(choose() * options.length)]);
        const after = store.getState().decks;
        if (STEP_ORDER.some((t) => after[t].draw.length > s.decks[t].draw.length)) reshuffles++;
      } else if (s.phase === 'ATTEMPT') {
        s.resolveAttempt(choose() < 0.3);
      } else {
        turns[s.currentPlayerId] = (turns[s.currentPlayerId] ?? 0) + 1;
        s.nextTurn();
      }
      checkCards();
    }

    const end = store.getState();
    expect(end.phase).toBe('GAME_OVER');
    expect(reshuffles).toBeGreaterThan(0);
    expect(end.turnOrder.map((id) => turns[id])).toEqual(Array(3).fill(end.round));
    expect(Math.max(...scores())).toBeGreaterThanOrEqual(30);
  });
});
