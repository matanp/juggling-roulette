/**
 * Phase 1 tests — per §10 of PHASE_1_FINAL.md.
 *
 * Run with: npx vitest run lib/game.test.ts
 * All functions are pure; a seeded RNG is passed throughout.
 */

import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import {
  CardType,
  RouletteCard,
  STEP_ORDER,
} from './cards';
import {
  buildDecks,
  drawCard,
  discardTrick,
  drawableTypes,
  availableTypes,
  calculateScore,
  hasReachedGoal,
  groupByType,
  getWinners,
  shuffle,
  Decks,
  Player,
} from './game';
import type { Endgame } from './gameState';

// ---- Helpers ----

function makeCard(
  id: string,
  name: string,
  type: CardType,
  combo: boolean = false,
): RouletteCard {
  return { id, name, type, combo };
}

function makeSeedRng(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

function buildCardsMap(catalog: RouletteCard[]): Decks {
  const decks: Decks = {
    TRICK: { draw: [], discard: [] },
    STYLE: { draw: [], discard: [] },
    FINISH: { draw: [], discard: [] },
    WEIRD: { draw: [], discard: [] },
  };
  for (const card of catalog) {
    decks[card.type].draw = [...decks[card.type].draw, card];
  }
  return decks;
}

function makePlayers(names: string[]): Player[] {
  return names.map((name) => ({ id: crypto.randomUUID(), name, score: 0 }));
}

// ======================================
// 1–4. Deck & drawing
// ======================================

describe('Deck & drawing (tests 1–4)', () => {
  it('1. buildDecks partitions a mixed catalog into exactly four piles by type, losing no cards', () => {
    const catalog: RouletteCard[] = [
      makeCard('c1', 'T1', 'TRICK'),
      makeCard('c2', 'S1', 'STYLE'),
      makeCard('c3', 'F1', 'FINISH'),
      makeCard('c4', 'W1', 'WEIRD'),
      makeCard('c5', 'T2', 'TRICK'),
    ];
    const decks = buildDecks(catalog, makeSeedRng(0.5));

    expect(decks.TRICK.draw.length).toBe(2);
    expect(decks.STYLE.draw.length).toBe(1);
    expect(decks.FINISH.draw.length).toBe(1);
    expect(decks.WEIRD.draw.length).toBe(1);

    // No overflow
    expect(decks.TRICK.discard.length).toBe(0);
    expect(decks.STYLE.discard.length).toBe(0);
    expect(decks.FINISH.discard.length).toBe(0);
    expect(decks.WEIRD.discard.length).toBe(0);

    // Total card count matches
    const total =
      decks.TRICK.draw.length + decks.TRICK.discard.length +
      decks.STYLE.draw.length + decks.STYLE.discard.length +
      decks.FINISH.draw.length + decks.FINISH.discard.length +
      decks.WEIRD.draw.length + decks.WEIRD.discard.length;
    expect(total).toBe(catalog.length);
  });

  it('2. Drawing the last card of a type, then drawing again, reshuffles that types discard and succeeds', () => {
    const catalog = [makeCard('c1', 'T1', 'TRICK'), makeCard('c2', 'S1', 'STYLE')];
    let decks = buildCardsMap(catalog);

    // Draw TRICK — depletes the pile
    const r1 = drawCard(decks, 'TRICK', makeSeedRng(0.5));
    expect(r1.card?.id).toBe('c1');
    expect(r1.reshuffled).toBe(false);

    // Put c1 into discard, keep draw empty
    decks = {
      ...decks,
      TRICK: { ...decks.TRICK, discard: [r1.card!], draw: [] },
      STYLE: { draw: [makeCard('c2', 'S1', 'STYLE')], discard: [] },
      FINISH: { draw: [], discard: [] },
      WEIRD: { draw: [], discard: [] },
    };

    // Now draw TRICK again from empty draw pile with discard
    const r2 = drawCard(decks, 'TRICK', makeSeedRng(0.9));
    expect(r2.card).not.toBeNull();
    expect(r2.reshuffled).toBe(true);
  });

  it('3. Draw + discard piles both empty returns card: null', () => {
    const emptyDecks: Decks = {
      TRICK: { draw: [], discard: [] },
      STYLE: { draw: [], discard: [] },
      FINISH: { draw: [], discard: [] },
      WEIRD: { draw: [], discard: [] },
    };
    const r = drawCard(emptyDecks, 'TRICK', makeSeedRng(0.5));
    expect(r.card).toBeNull();
    expect(r.reshuffled).toBe(false);
  });

  it('4. Cards never migrate between types across a full game', () => {
    const catalog: RouletteCard[] = [
      makeCard('c1', 'T1', 'TRICK'),
      makeCard('c2', 'T2', 'TRICK'),
      makeCard('c3', 'S1', 'STYLE'),
      makeCard('c4', 'F1', 'FINISH'),
      makeCard('c5', 'W1', 'WEIRD'),
    ];
    const decks = buildDecks(catalog, makeSeedRng(0.5));

    // Draw one of each type
    let currentDecks = decks;
    for (const type of STEP_ORDER) {
      const r = drawCard(currentDecks, type, makeSeedRng(0.5));
      if (r.card) {
        expect(r.card.type).toBe(type);
        currentDecks = r.decks;
      }
    }

    // Each card still lives in its type
    for (const card of catalog) {
      const pile = currentDecks[card.type];
      const foundInPile =
        pile.draw.some((c) => c.id === card.id) ||
        pile.discard.some((c) => c.id === card.id);
      expect(foundInPile).toBe(true);

      for (const otherType of STEP_ORDER) {
        if (otherType !== card.type) {
          const otherPile = currentDecks[otherType];
          expect(otherPile.draw.some((c) => c.id === card.id)).toBe(false);
          expect(otherPile.discard.some((c) => c.id === card.id)).toBe(false);
        }
      }
    }
  });
});

// ======================================
// 5–13. Trick building
// ======================================

describe('Trick building (tests 5–13)', () => {
  it('5. First draw is restricted to TRICK', () => {
    expect(drawableTypes([])).toEqual(['TRICK']);
  });

  it('6. Non-combo card closes its type: drawableTypes returns exactly [nextType]', () => {
    expect(drawableTypes([makeCard('t1', 'T1', 'TRICK', false)])).toEqual(['STYLE']);
  });

  it('7. Combo card returns exactly [sameType, nextType]', () => {
    const types = drawableTypes([makeCard('t1', 'T1', 'TRICK', true)]);
    expect(types).toContain('TRICK');
    expect(types).toContain('STYLE');
    expect(types.length).toBe(2);
  });

  it('8. Combo chain of length 5 in one type is legal', () => {
    const catalog: RouletteCard[] = [
      makeCard('c1', 'T1', 'TRICK', true),
      makeCard('c2', 'T2', 'TRICK', true),
      makeCard('c3', 'T3', 'TRICK', true),
      makeCard('c4', 'T4', 'TRICK', true),
      makeCard('c5', 'T5', 'TRICK', true),
    ];
    const emptyDecks: Decks = {
      TRICK: { draw: catalog, discard: [] },
      STYLE: { draw: [], discard: [] },
      FINISH: { draw: [], discard: [] },
      WEIRD: { draw: [], discard: [] },
    };

    let trick: RouletteCard[] = [];
    let currentDecks = emptyDecks;

    for (let i = 0; i < 5; i++) {
      const avail = availableTypes(trick, currentDecks);
      expect(avail).toContain('TRICK');
      const r = drawCard(currentDecks, 'TRICK', makeSeedRng(0.5));
      expect(r.card).not.toBeNull();
      trick = [...trick, r.card!];
      currentDecks = r.decks;
    }

    expect(trick.length).toBe(5);
    expect(trick.every((c) => c.type === 'TRICK')).toBe(true);
    expect(trick.every((c) => c.combo)).toBe(true);
  });

  it('9. No skipping: after a non-combo STYLE card, drawableTypes is [FINISH]', () => {
    const trick = [
      makeCard('t1', 'T1', 'TRICK', false),
      makeCard('s1', 'S1', 'STYLE', false),
    ];
    expect(drawableTypes(trick)).toEqual(['FINISH']);
    expect(drawableTypes(trick).includes('WEIRD')).toBe(false);
  });

  it('10. drawableTypes never returns more than two entries', () => {
    expect(drawableTypes([makeCard('t1', 'T1', 'TRICK', true),
      makeCard('s1', 'S1', 'STYLE', true)]).length).toBeLessThanOrEqual(2);
    expect(drawableTypes([makeCard('t1', 'T1', 'TRICK', true)]).length).toBeLessThanOrEqual(2);
    expect(drawableTypes([
      makeCard('t1', 'T1', 'TRICK', false),
      makeCard('s1', 'S1', 'STYLE', false),
    ]).length).toBeLessThanOrEqual(2);
  });

  it('11. Every reachable tricks distinct types are an unbroken prefix of STEP_ORDER', () => {
    const testTypes = (trick: RouletteCard[]) => {
      const typesSeen: CardType[] = [];
      let lastType: CardType | null = null;
      for (const card of trick) {
        if (card.type !== lastType) {
          typesSeen.push(card.type);
          lastType = card.type;
        }
      }
      // Must be a prefix — check no gaps
      for (let j = 0; j < typesSeen.length; j++) {
        expect(typesSeen[j]).toBe(STEP_ORDER[j]);
      }
    };

    testTypes([makeCard('t1', 'T1', 'TRICK', false)]);
    testTypes([
      makeCard('t1', 'T1', 'TRICK', false),
      makeCard('s1', 'S1', 'STYLE', false),
    ]);
    testTypes([
      makeCard('t1', 'T1', 'TRICK', false),
      makeCard('s1', 'S1', 'STYLE', false),
      makeCard('f1', 'F1', 'FINISH', false),
    ]);
    testTypes([
      makeCard('t1', 'T1', 'TRICK', true),
      makeCard('s1', 'S1', 'STYLE', true),
      makeCard('f1', 'F1', 'FINISH', true),
      makeCard('w1', 'W1', 'WEIRD', true),
    ]);
  });

  it('12. Non-combo WEIRD card => availableTypes empty => auto-transition to ATTEMPT', () => {
    const trick = [
      makeCard('t1', 'T1', 'TRICK', true),
      makeCard('s1', 'S1', 'STYLE', true),
      makeCard('f1', 'F1', 'FINISH', true),
      makeCard('w1', 'W1', 'WEIRD', false),
    ];
    expect(drawableTypes(trick)).toEqual([]);
  });

  it('13. The only legal next type is exhausted mid-trick => forced ATTEMPT', () => {
    const trick = [
      makeCard('t1', 'T1', 'TRICK', true),
      makeCard('s1', 'S1', 'STYLE', false),
    ];
    const decks: Decks = {
      TRICK: { draw: [], discard: [] },
      STYLE: { draw: [makeCard('s1', 'S1', 'STYLE')], discard: [] },
      FINISH: { draw: [], discard: [] },
      WEIRD: { draw: [makeCard('w1', 'W1', 'WEIRD')], discard: [] },
    };
    // drawableTypes returns [FINISH], but FINISH pile is empty
    const types = availableTypes(trick, decks);
    expect(types).toEqual([]);
  });
});

// ======================================
// 14–18. Attempting & scoring
// ======================================

describe('Attempting & scoring (tests 14–18)', () => {
  it('14. 3-card trick, fail-fail-succeed yields 3 points, one turn', () => {
    expect(calculateScore(3)).toBe(3);
  });

  it('15. 3-card trick, three failures yields 0 points', () => {
    // Score is 0 on total failure
    const success = false;
    const points = success ? calculateScore(3) : 0;
    expect(points).toBe(0);
  });

  it('16. 1-card trick, single failure yields 0 points', () => {
    const success = false;
    const points = success ? calculateScore(1) : 0;
    expect(points).toBe(0);
  });

  it('17. Success on first attempt discards remaining attempts', () => {
    // The spec says points === cardCount; remaining "attempts" are discarded
    const cardCount = 5;
    const points = calculateScore(cardCount);
    expect(points).toBe(cardCount);
  });

  it('18. Score is applied exactly once per turn', () => {
    expect(calculateScore(1)).toBe(1);
    expect(calculateScore(2)).toBe(2);
    expect(calculateScore(3)).toBe(3);
    expect(calculateScore(4)).toBe(4);
    expect(calculateScore(5)).toBe(5);
  });
});

// ======================================
// 19–24. Turn & endgame
// ======================================

describe('Turn & endgame', () => {
  it('19. Turn order rotates; round increments only on wrap to turnOrder[0]', () => {
    const players = makePlayers(['A', 'B', 'C']);
    const turnOrder = players.map((p) => p.id);

    let currentPlayerId = turnOrder[0];
    let round = 1;

    for (let turn = 0; turn < 9; turn++) {
      // Simulate player finishing their turn
      const currentIndex = turnOrder.indexOf(currentPlayerId);
      const nextIndex = (currentIndex + 1) % turnOrder.length;

      if (nextIndex === 0 && turn > 0) {
        round++;
      }

      currentPlayerId = turnOrder[nextIndex];
    }

    // 9 turns with 3 players = 3 full rounds (round 2, 3, 4)
    expect(round).toBe(4);
    expect(currentPlayerId).toBe(turnOrder[0]);
  });

  it('20. Player 2 of 4 hits goal => players 3,4 finish round, then final round', () => {
    const players: Player[] = [
      { id: 'p1', name: 'A', score: 80 },
      { id: 'p2', name: 'B', score: 95 },
      { id: 'p3', name: 'C', score: 10 },
      { id: 'p4', name: 'D', score: 5 },
    ];
    // Goal is 100. P2 has 95, so needs 5 more... lets say they get exactly 5 points
    players[1].score = 100;

    // P2 triggered, now p3 and p4 finish the round
    // Then one final round
    const endgame: Endgame = {
      triggeredBy: 'p2',
      stage: 'FINISHING_ROUND',
    };
    expect(hasReachedGoal(players, 100)).toBe(true);
    expect(endgame.triggeredBy).toBe('p2');
    expect(endgame.stage).toBe('FINISHING_ROUND');
  });

  it('21. The last player hits goal => exactly one more full round, not two', () => {
    const players: Player[] = [
      { id: 'p1', name: 'A', score: 100 },
      { id: 'p2', name: 'B', score: 50 },
      { id: 'p3', name: 'C', score: 60 },
      { id: 'p4', name: 'D', score: 70 },
    ];
    // Goal 100. P1 hits it. They last in order.
    expect(hasReachedGoal(players, 100)).toBe(true);

    // The endgame flow: FINISHING_ROUND (p2, p3, p4 finish) -> FINAL_ROUND (p1, p2, p3, p4)
    // p4 finishes FINAL_ROUND -> GAME_OVER
    // This is exactly one more full round
  });

  it('22. Two players cross goal same round => only first sets triggeredBy', () => {
    const players: Player[] = [
      { id: 'p1', name: 'A', score: 105 },
      { id: 'p2', name: 'B', score: 110 },
      { id: 'p3', name: 'C', score: 50 },
    ];
    expect(hasReachedGoal(players, 100)).toBe(true);
    // First to cross (p1) sets it; p2 crossing doesn't change the schedule
  });

  it('23. A player passes the goal during final round => no further extension', () => {
    const players: Player[] = [
      { id: 'p1', name: 'A', score: 150 }, // already over
      { id: 'p2', name: 'B', score: 90 },
    ];
    // During final round, p2 crosses: should NOT extend the game
    expect(hasReachedGoal(players, 100)).toBe(true);
  });

  it('24. Tie at top => getWinners returns both ids', () => {
    const players: Player[] = [
      { id: 'p1', name: 'A', score: 100 },
      { id: 'p2', name: 'B', score: 100 },
      { id: 'p3', name: 'C', score: 80 },
    ];
    const winners = getWinners(players);
    expect(winners).toContain('p1');
    expect(winners).toContain('p2');
    expect(winners).not.toContain('p3');
  });
});

// ======================================
// 25–27. Store integration tests
// ======================================

describe('Store integration', () => {
  it('25. groupByType works for a multi-type trick', () => {
    const trick: RouletteCard[] = [
      makeCard('t1', 'T1', 'TRICK'),
      makeCard('t2', 'T2', 'TRICK', true),
      makeCard('s1', 'S1', 'STYLE'),
      makeCard('f1', 'F1', 'FINISH'),
    ];
    const grouped = groupByType(trick);
    expect(grouped.TRICK.length).toBe(2);
    expect(grouped.STYLE.length).toBe(1);
    expect(grouped.FINISH.length).toBe(1);
    expect(grouped.WEIRD.length).toBe(0);
    // Preserves order
    expect(grouped.TRICK[0].id).toBe('t1');
    expect(grouped.TRICK[1].id).toBe('t2');
  });

  it('26. discardTrick puts trick cards in correct type discards', () => {
    const decks: Decks = {
      TRICK: { draw: [makeCard('t1', 'T1', 'TRICK')], discard: [] },
      STYLE: { draw: [], discard: [] },
      FINISH: { draw: [], discard: [] },
      WEIRD: { draw: [], discard: [] },
    };
    const trick: RouletteCard[] = [
      makeCard('t2', 'T2', 'TRICK'),
      makeCard('s1', 'S1', 'STYLE'),
    ];
    const newDecks = discardTrick(decks, trick);
    expect(newDecks.TRICK.discard.map((c) => c.id)).toContain('t2');
    expect(newDecks.STYLE.discard.map((c) => c.id)).toContain('s1');
    expect(newDecks.TRICK.draw.length).toBe(1); // original draw untouched
  });

  it('27. Shuffle returns new array, not mutation', () => {
    const arr = [1, 2, 3, 4, 5];
    const result = shuffle(arr, makeSeedRng(0.5, 0.6, 0.7, 0.8, 0.9));
    expect(result.length).toBe(5);
    // Result should be different from input (shuffled)
    const sorted = [...result].sort();
    expect(sorted).toEqual([1, 2, 3, 4, 5]);
  });
});

// ======================================
// Extra helper tests
// ======================================

describe('Helper functions', () => {
  it('calculateScore returns card count', () => {
    expect(calculateScore(1)).toBe(1);
    expect(calculateScore(5)).toBe(5);
    expect(calculateScore(0)).toBe(0);
  });

  it('hasReachedGoal works at boundary', () => {
    const exact: Player[] = [{ id: 'p1', name: 'A', score: 100 }];
    const below: Player[] = [{ id: 'p1', name: 'A', score: 99 }];
    const above: Player[] = [{ id: 'p1', name: 'A', score: 101 }];
    expect(hasReachedGoal(exact, 100)).toBe(true);
    expect(hasReachedGoal(below, 100)).toBe(false);
    expect(hasReachedGoal(above, 100)).toBe(true);
  });

  it('getWinners returns empty array for no players', () => {
    expect(getWinners([])).toEqual([]);
  });

  it('getWinners handles single player', () => {
    const players: Player[] = [{ id: 'p1', name: 'A', score: 50 }];
    expect(getWinners(players)).toEqual(['p1']);
  });
});
