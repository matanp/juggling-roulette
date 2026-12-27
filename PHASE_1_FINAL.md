# Phase 1: Game State & Core Logic

*Pure logic + state store. No UI, no React components, no server calls.*

Reconciled against `rules.md` (which now states the four-pile model explicitly).

---

## 0. Decisions

| Decision | Choice | Why |
|---|---|---|
| **Where the game runs** | **Local only, one device**, passed around the circle | Everyone is standing in the same room juggling. No lobby, no sync, no auth on the game path. |
| **Persistence** | `localStorage` via `zustand/middleware` `persist` | Survives an accidental refresh or backgrounded tab mid-game. Nothing else needs to survive. |
| **Role of the DB** | *Not in phase 1.* Card catalog wired in via `startGame` parameter in Phase 2. |
| **Cards → game** | **Snapshotted at `startGame`** | Cards are copied into the decks once. An admin adding or deleting a card mid-game cannot mutate a running game. |
| **State transitions** | Synchronous, pure | No `async` anywhere in `game.ts` or the store actions. |

---

## 1. File structure

```
lib/
  cards.ts       // sync: returns RouletteCard[] (seeded or empty in phase 1; wired in phase 2).
  game.ts        // pure functions. No React, no Zustand, no I/O, no Math.random.
  gameState.ts   // Zustand store: holds state, calls game.ts, persists, handles undo.
```

The dependency arrow only points one way: `gameState.ts → game.ts`. `game.ts` imports nothing from the app. `cards.ts` is a plain data file, not a fetch layer.

---

## 2. Types

Card type is a **string union matching the Prisma `CardType` enum**, not a numeric enum — the values cross the DB boundary and get serialized into `localStorage`, and numeric enums reverse-map into junk keys.

```typescript
export type CardType = 'TRICK' | 'STYLE' | 'FINISH' | 'WEIRD';

/** Draw order. Index into this = "step". */
export const STEP_ORDER: readonly CardType[] = ['TRICK', 'STYLE', 'FINISH', 'WEIRD'] as const;

export interface RouletteCard {
  id: string;
  name: string;
  type: CardType;
  combo: boolean;   // true = may draw one more of the same type immediately after
}

export interface Player {
  id: string;
  name: string;
  score: number;
}

export interface Pile {
  draw: RouletteCard[];      // index 0 = top
  discard: RouletteCard[];
}

export type Decks = Record<CardType, Pile>;
```

---

## 3. State

### 3.0 Phase boundary (sync cards)

`startGame(names, goal, cards)` receives `cards` as a plain array — no async, no Prisma import, no fetch. Phase 2 wires the fetch; Phase 1 passes `RouletteCard[]` directly.

### 3.1 The trick is one flat array

The single most important change from the previous draft: the trick in progress is **one array in draw order**, not a `currentStepCards` + `lockedSteps` pair.

```typescript
trick: RouletteCard[];   // e.g. [TRICK, TRICK(combo child), STYLE] — stopped after STYLE
```

Everything else is derived from it:

| Derivation | From |
|---|---|
| Card count / points / attempts | `trick.length` |
| Which types may still be drawn | last card's type + `combo` flag |
| Is a combo chain live | `trick.at(-1)?.combo === true` |
| Grouping for `TrickSequence` / `ComboStack` UI | `groupByType(trick)` |
| Which slots are unfilled | `STEP_ORDER` after the last card's type |

**The invariant — no skipping.** Types cannot be skipped (`rules.md`: declining a type ends the trick), so the distinct types along the array form an unbroken **prefix** of `STEP_ORDER`, in order, each advancing by exactly one. A trick is `[TRICK…][STYLE…][FINISH…][WEIRD…]`, truncated wherever the player stopped, with combo cards repeating within a type. `[TRICK, FINISH]` is not reachable.

Concretely: at most **two** draws are ever legal from a given position — the same type again (combo only) or the next type — which is exactly the UI's two-button choice plus "stop". There is no separate "locked" concept and no auto-advance transition.

### 3.2 Store shape

```typescript
export type Phase = 'SETUP' | 'DRAW' | 'ATTEMPT' | 'RESULT' | 'GAME_OVER';

export interface Endgame {
  triggeredBy: string;                          // player id who first hit the goal
  stage: 'FINISHING_ROUND' | 'FINAL_ROUND';
}

export interface TurnResult {
  playerId: string;
  cardCount: number;
  success: boolean;
  points: number;                               // cardCount on success, 0 on failure
}

export interface GameState {
  phase: Phase;

  // Players & turn order
  players: Player[];
  turnOrder: string[];                          // player ids; fixed for the whole game
  currentPlayerId: string;
  round: number;                                // 1-based; increments when turn wraps to turnOrder[0]

  // Cards
  decks: Decks;
  trick: RouletteCard[];

  // Attempting
  attemptsRemaining: number;                    // 0 outside the ATTEMPT phase
  lastResult: TurnResult | null;                // what RESULT displays

  // Goal & endgame
  goal: number;
  endgame: Endgame | null;                      // null until someone reaches the goal

  // Undo
  past: Snapshot[];                             // capped at 10, see §7
}
```

Gone from the previous draft: `currentTrickStepIndex`, `currentStepCards`, `lockedSteps`, `lastRound`, and the `NEXT_TURN` phase (a transition, not a state — `RESULT` already means "showing what happened, waiting for a tap").

`endgame` replaces `lastRound: boolean`, which could not represent the two distinct states `rules.md` requires: *finish the current round*, then *play one final round*.

---

## 4. `lib/game.ts` — pure function contracts

Every function is `(input) => new output`. No mutation of arguments, no `Math.random` — **the RNG is injected** so that reshuffles and combo chains are deterministically testable.

```typescript
export type Rng = () => number;   // [0, 1), Math.random-compatible

/** Fisher-Yates. Returns a new array. */
export function shuffle<T>(items: T[], rng: Rng): T[];

/** Split a flat catalog into four shuffled piles. Empty discards. */
export function buildDecks(cards: RouletteCard[], rng: Rng): Decks;

/**
 * Draw one card of `type`.
 * If that type's draw pile is empty, its discard is shuffled in first.
 * If both are empty (every card of that type is in the current trick),
 * returns card: null — the caller must not treat this as an error.
 */
export function drawCard(
  decks: Decks,
  type: CardType,
  rng: Rng,
): { card: RouletteCard | null; decks: Decks; reshuffled: boolean };

/** Move a finished trick into the matching per-type discards. */
export function discardTrick(decks: Decks, trick: RouletteCard[]): Decks;

/**
 * Which types the player may legally draw right now. Never more than two —
 * types cannot be skipped, so the only choices are "same type again" and "next type".
 *  - empty trick            → ['TRICK']
 *  - last card is combo     → [lastType, nextType?]     // chain, or advance
 *  - last card is non-combo → [nextType?]               // advance only
 *  - last card is WEIRD, non-combo → []                 // trick is maxed out
 * Does NOT account for exhausted piles — see availableTypes().
 */
export function drawableTypes(trick: RouletteCard[]): CardType[];

/** drawableTypes() minus any type whose draw AND discard piles are both empty. */
export function availableTypes(trick: RouletteCard[], decks: Decks): CardType[];

/** points === card count. Separate function so bonuses can land here later. */
export function calculateScore(cardCount: number): number;

/** Renamed from shouldEndGame — it detects the trigger, not the end. */
export function hasReachedGoal(players: Player[], goal: number): boolean;

/** Group a trick for display. Preserves draw order within each type. */
export function groupByType(trick: RouletteCard[]): Record<CardType, RouletteCard[]>;

/** Highest score; returns >1 id on a tie (rules.md: tied players share the win). */
export function getWinners(players: Player[]): string[];
```

Note there is **no `advanceTurn` in `game.ts`**. The previous draft's signature `(turnOrder, currentPlayerId, isLastRound)` could not compute its own return value — deciding the endgame stage needs `players`, `goal`, and the round boundary. Turn advancement is a store action (§6.5) that owns all of that. Its returned `newTurnOrder` is also dropped: turn order never changes after `startGame`.

---

## 5. Turn flow

```
SETUP ──startGame()──▶ DRAW ⇄ drawCard(type)
                        │
                        ├─ stopAndAttempt()  (trick.length ≥ 1)
                        └─ auto, when availableTypes() is empty
                        ▼
                     ATTEMPT ──resolveAttempt(success)──┐
                        ▲                               │
                        └── failed, attemptsRemaining>0 ┘
                        │
                        ▼ (succeeded, or attemptsRemaining hit 0)
                     RESULT ──nextTurn()──▶ DRAW  |  GAME_OVER
```

**Attempting.** On entering `ATTEMPT`, `attemptsRemaining = trick.length`.

- `resolveAttempt(true)` → score `+= calculateScore(trick.length)`, straight to `RESULT`. Remaining attempts are discarded; the player stops as soon as one lands.
- `resolveAttempt(false)` → `attemptsRemaining--`. If it reaches `0`, the player scores **0** and goes to `RESULT`. Otherwise stay in `ATTEMPT`.

Scoring happens **once per turn**, at the transition into `RESULT` — never per attempt. The trick stays fully visible in state for the whole `ATTEMPT` and `RESULT` phases; it is only discarded by `nextTurn()`.

---

## 6. Store actions (`lib/gameState.ts`)

```typescript
startGame(names: string[], goal: number, cards: RouletteCard[]): void
```
Builds players (`crypto.randomUUID()` ids, score 0), sets `turnOrder` to entry order, `round = 1`, `buildDecks(cards, Math.random)`, `phase = 'DRAW'`, clears `endgame`/`past`. Rejects <1 player, a goal ≤ 0, or a catalog with zero TRICK cards.

```typescript
draw(type: CardType): void
```
Requires `phase === 'DRAW'` and `type ∈ availableTypes(trick, decks)`. The `type` argument is what disambiguates "chain the combo" from "advance to the next type" — the only two things it can ever be. Appends the drawn card to `trick`. If `drawCard` returns `null` (exhausted pile), it is a no-op — `availableTypes` should have prevented the call. After appending, if `availableTypes()` is now empty (a non-combo WEIRD card, or the only legal next type is exhausted), transition straight to `ATTEMPT`.

```typescript
stopAndAttempt(): void
```
Requires `phase === 'DRAW'` and `trick.length ≥ 1`. Sets `attemptsRemaining = trick.length`, `phase = 'ATTEMPT'`.

```typescript
resolveAttempt(success: boolean): void
```
Per §5. On reaching `RESULT`, writes `lastResult` and — if `endgame === null` and `hasReachedGoal(players, goal)` — sets `endgame = { triggeredBy: currentPlayerId, stage: 'FINISHING_ROUND' }`.

```typescript
nextTurn(): void
```
Requires `phase === 'RESULT'`. In order:

1. `decks = discardTrick(decks, trick)`; `trick = []`; `attemptsRemaining = 0`.
2. `nextIndex = (turnOrder.indexOf(currentPlayerId) + 1) % turnOrder.length`.
3. If `nextIndex === 0` — the round just wrapped:
   - `endgame === null` → `round++`, continue.
   - `endgame.stage === 'FINISHING_ROUND'` → `round++`, `stage = 'FINAL_ROUND'`, continue.
   - `endgame.stage === 'FINAL_ROUND'` → `phase = 'GAME_OVER'`, **stop here** (leave `currentPlayerId` as-is).
4. `currentPlayerId = turnOrder[nextIndex]`; `phase = 'DRAW'`.

Anchoring the round boundary to `turnOrder[0]` is what guarantees rules.md's "all players will have completed the same number of turns." It also handles the awkward case for free: if the **last** player in turn order triggers the goal, their round is already over, so the very next wrap promotes `FINISHING_ROUND → FINAL_ROUND` without an extra round of play.

```typescript
undo(): void      // §7
resetGame(): void // back to SETUP, wipes persisted state
```

---

## 7. Undo

This is a physical game played on a passed-around phone. Mis-taps — wrong player marked failed, drew when they meant to stop — will happen, and retrofitting undo later is expensive.

Because every action is a whole-state replacement, undo is a stack of snapshots:

```typescript
type Snapshot = Omit<GameState, 'past'>;
```

Every mutating action pushes the pre-action snapshot onto `past` (capped at **10**, oldest dropped). `undo()` pops and replaces. `past` is **not persisted** — a refresh loses undo history but not the game.

Caveat to state in the UI: undoing a draw returns the card to state, but its position in the shuffled pile is restored exactly as it was, so redrawing yields the same card. That's the honest behaviour for a card game — the card was already revealed.

---

## 8. Persistence

```typescript
persist(storeFn, {
  name: 'juggling-roulette',
  version: 1,
  partialize: (s) => ({ ...s, past: [] }),   // never persist undo history
  skipHydration: true,                       // avoid Next.js SSR hydration mismatch
})
```

`skipHydration` plus an explicit `useGameStore.persist.rehydrate()` in a mount effect. Without it, the server renders `SETUP` while the client has a live game, and React screams. Phase 2 needs a `mounted` guard on the game page before rendering any persisted state.

Bump `version` and add a `migrate` whenever the shape changes — a stale localStorage blob from an earlier build is the most likely bug in this project after Phase 3.

---

## 9. Derived selectors

Kept as plain functions over state, not stored fields:

```typescript
currentPlayer(s)        // players.find(p => p.id === s.currentPlayerId)
comboActive(s)          // s.trick.at(-1)?.combo === true
canAttempt(s)           // s.phase === 'DRAW' && s.trick.length >= 1
canDraw(s)              // s.phase === 'DRAW' && availableTypes(s.trick, s.decks).length > 0
pendingPoints(s)        // calculateScore(s.trick.length) — "risking N points" in the UI
pileCounts(s)           // Record<CardType, {draw: number, discard: number}> for DeckCounter
turnsLeftInGame(s)      // null unless endgame !== null; drives the "final round!" banner
```

`canAttempt` is `trick.length >= 1`, **not** the previous draft's `currentStepCards.length > 0` — under the old two-field model, a lone non-combo TRICK card left `currentStepCards` empty and wrongly blocked the player from attempting a legal 1-card trick.

---

## 10. Tests (`lib/game.test.ts`)

Phase 1 has no UI, so it is fully unit-testable and should be fully unit-tested. Pass a seeded RNG throughout. Cases 9–13 are the no-skip rule, which is the constraint most likely to be violated by a plausible-looking refactor — keep them.

**Deck & drawing**
1. `buildDecks` partitions a mixed catalog into exactly four piles by type, losing no cards.
2. Drawing the last card of a type, then drawing again, reshuffles that type's discard and succeeds.
3. Draw + discard piles both empty (all cards of the type are in the trick) → `drawCard` returns `card: null`, and that type is absent from `availableTypes`.
4. Cards never migrate between types across a full game.

**Trick building**
5. First draw is restricted to `TRICK`.
6. Non-combo card closes its type: `drawableTypes` returns exactly `[nextType]`.
7. Combo card returns exactly `[sameType, nextType]` — the chain is optional, and taking the next type instead abandons it.
8. Combo chain of length 5 in one type is legal and contributes 5 cards.
9. **No skipping**: after a non-combo STYLE card, `drawableTypes` is `['FINISH']` and never `'WEIRD'`. Attempting `draw('WEIRD')` from there is rejected. Going backwards (FINISH then STYLE) is rejected.
10. `drawableTypes` never returns more than two entries, from any reachable position.
11. Every reachable trick's distinct types are an unbroken prefix of `STEP_ORDER`.
12. Non-combo WEIRD card → `availableTypes` empty → auto-transition to `ATTEMPT`.
13. The only legal next type is exhausted mid-trick → `availableTypes` empty → forced `ATTEMPT` with what's in hand (no skipping past it).

**Attempting & scoring**
14. 3-card trick, fail-fail-succeed → 3 points, one turn.
15. 3-card trick, three failures → 0 points, no penalty.
16. 1-card trick, single failure → 0 points, turn ends.
17. Success on the first attempt discards the remaining attempts.
18. Score is applied exactly once per turn.

**Turn & endgame**
19. Turn order rotates; `round` increments only on the wrap to `turnOrder[0]`.
20. Player 2 of 4 hits the goal → players 3 and 4 finish the round, then all four play one final round, then `GAME_OVER`. Everyone has an equal turn count.
21. The **last** player in turn order hits the goal → exactly one more full round, not two.
22. Two players cross the goal in the same round → only the first sets `triggeredBy`; the schedule is unchanged.
23. A player passes the goal *during* the final round → no further extension.
24. Tie at the top → `getWinners` returns both ids.

**Store**
25. Every trick's cards land in the correct type discards after `nextTurn`.
26. `undo` after `resolveAttempt(false)` restores the exact prior state including `attemptsRemaining`.
27. A persisted mid-game state rehydrates into an identical store.

---

## 11. Out of scope for Phase 1

No components, no styling, no animation, no routing, no multi-device sync, no game history/stats, no card weighting or difficulty tiers. `calculateScore(cardCount)` is the extension point if scoring gets richer later.
