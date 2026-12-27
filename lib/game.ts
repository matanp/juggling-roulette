/**
 * Pure game logic. No React, no Zustand, no I/O, no Math.random.
 *
 * Every function is (input) => new output. No mutation of arguments.
 * The RNG is injected for deterministically testable reshuffles and combo chains.
 */

import { CardType, RouletteCard, STEP_ORDER } from './cards';

export type Rng = () => number; // [0, 1), Math.random-compatible

// ---------------------------------------------------------------------------
// Deck helpers
// ---------------------------------------------------------------------------

/** Fisher-Yates shuffle. Returns a **new** array. */
export function shuffle<T>(items: T[], rng: Rng): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Split a flat catalog into four shuffled piles. Empty discards. */
export function buildDecks(cards: RouletteCard[], rng: Rng): Decks {
  const byType = new Map<CardType, RouletteCard[]>();
  for (const type of STEP_ORDER) {
    byType.set(type, []);
  }
  for (const card of cards) {
    byType.get(card.type)!.push(card);
  }
  const result: Decks = {} as Decks;
  for (const type of STEP_ORDER) {
    result[type] = {
      draw: shuffle(byType.get(type)!, rng),
      discard: [],
    };
  }
  return result;
}

// ---------------------------------------------------------------------------
// Card drawing
// ---------------------------------------------------------------------------

export interface DrawResult {
  card: RouletteCard | null;
  decks: Decks;
  reshuffled: boolean;
}

/**
 * Draw one card of `type`. The card leaves the piles: it belongs to the trick
 * until discardTrick() puts it in the discard.
 * If that type's draw pile is empty, its discard is shuffled in first.
 * If both are empty (every card of that type is in the current trick),
 * returns { card: null, decks, reshuffled: false } — the caller must not
 * treat this as an error.
 */
export function drawCard(decks: Decks, type: CardType, rng: Rng): DrawResult {
  const pile = decks[type];
  let decksOut: Decks = { ...decks };
  let reshuffled = false;
  let drawPile: RouletteCard[] = [...pile.draw];

  if (drawPile.length === 0) {
    if (pile.discard.length > 0) {
      drawPile = shuffle(pile.discard, rng);
      reshuffled = true;
    } else {
      // Both empty — nothing to draw; decks are unchanged.
      return { card: null, decks: decksOut, reshuffled: false };
    }
  }

  const card = drawPile.pop()!;

  decksOut = {
    ...decksOut,
    [type]: {
      draw: drawPile,
      discard: reshuffled ? [] : [...pile.discard],
    },
  };

  return { card, decks: decksOut, reshuffled };
}

/** Move a finished trick into the matching per-type discards. */
export function discardTrick(decks: Decks, trick: RouletteCard[]): Decks {
  const result: Decks = {} as Decks;
  for (const type of STEP_ORDER) {
    result[type] = { ...decks[type] };
  }
  for (const card of trick) {
    result[card.type].discard = [...result[card.type].discard, card];
  }
  return result;
}

// ---------------------------------------------------------------------------
// Type helpers
// ---------------------------------------------------------------------------

/**
 * Given the last card in the trick, return its index in STEP_ORDER, or -1.
 */
function lastTypeIndex(trick: RouletteCard[]): number {
  if (trick.length === 0) return -1;
  return STEP_ORDER.indexOf(trick[trick.length - 1].type);
}

/**
 * Which types the player may legally draw right now. Never more than two.
 * See §4 of PHASE_1_FINAL.md for the exhaustive cases.
 */
export function drawableTypes(trick: RouletteCard[]): CardType[] {
  if (trick.length === 0) {
    // First draw is always TRICK.
    return ['TRICK'];
  }

  const lastIdx = lastTypeIndex(trick);
  const lastCard = trick[trick.length - 1];

  if (lastCard.combo) {
    // Can chain (same type again) and optionally advance to next type.
    const result: CardType[] = [STEP_ORDER[lastIdx]];
    if (lastIdx < STEP_ORDER.length - 1) {
      result.push(STEP_ORDER[lastIdx + 1]);
    }
    return result;
  }

  // Non-combo: advance only, if there is a next type.
  if (lastIdx < STEP_ORDER.length - 1) {
    return [STEP_ORDER[lastIdx + 1]];
  }

  // Last type is WEIRD, non-combo → trick is maxed out.
  return [];
}

/** drawableTypes() minus any type whose draw AND discard piles are both empty. */
export function availableTypes(trick: RouletteCard[], decks: Decks): CardType[] {
  return drawableTypes(trick).filter((type) => {
    const pile = decks[type];
    return pile.draw.length > 0 || pile.discard.length > 0;
  });
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

/**
 * Points = card count. Separate function so bonuses can land here later.
 */
export function calculateScore(cardCount: number): number {
  return cardCount;
}

// ---------------------------------------------------------------------------
// Endgame
// ---------------------------------------------------------------------------

export function hasReachedGoal(players: Player[], goal: number): boolean {
  return players.some((p) => p.score >= goal);
}

/**
 * Turns left in the game after the current one, or null while nobody has reached the goal.
 * Everyone finishes the round in which the goal was reached, then plays one final round.
 */
export function turnsLeftInGame(
  endgame: Endgame | null,
  turnOrder: string[],
  currentPlayerId: string,
): number | null {
  if (endgame === null) return null;
  const leftThisRound = turnOrder.length - 1 - turnOrder.indexOf(currentPlayerId);
  return endgame.stage === 'FINISHING_ROUND' ? leftThisRound + turnOrder.length : leftThisRound;
}

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

/** Group a trick for display. Preserves draw order within each type. */
export function groupByType(trick: RouletteCard[]): Record<string, RouletteCard[]> {
  const result: Record<string, RouletteCard[]> = {} as Record<string, RouletteCard[]>;
  for (const type of STEP_ORDER) {
    result[type] = [];
  }
  for (const card of trick) {
    result[card.type].push(card);
  }
  return result as Record<CardType, RouletteCard[]>;
}

// ---------------------------------------------------------------------------
// Winners
// ---------------------------------------------------------------------------

/** Highest score; returns >1 id on a tie. */
export function getWinners(players: Player[]): string[] {
  if (players.length === 0) return [];
  const maxScore = Math.max(...players.map((p) => p.score));
  return players.filter((p) => p.score === maxScore).map((p) => p.id);
}

// ---------------------------------------------------------------------------
// Deck counter helper
// ---------------------------------------------------------------------------

export interface PileCount {
  draw: number;
  discard: number;
}

export function getPileCounts(decks: Decks): Record<CardType, PileCount> {
  const result: Record<CardType, PileCount> = {} as Record<CardType, PileCount>;
  for (const type of STEP_ORDER) {
    const pile = decks[type];
    result[type] = { draw: pile.draw.length, discard: pile.discard.length };
  }
  return result;
}

// ---------------------------------------------------------------------------
// Types (re-exported from cards for convenience)
// ---------------------------------------------------------------------------

export type Decks = Record<CardType, Pile>;

export interface Pile {
  draw: RouletteCard[];
  discard: RouletteCard[];
}

export interface Endgame {
  triggeredBy: string;
  stage: 'FINISHING_ROUND' | 'FINAL_ROUND';
}

export interface Player {
  id: string;
  name: string;
  score: number;
}
