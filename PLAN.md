# Juggling Roulette — Implementation Plan

## Current State

| Layer | Status | Details |
|---|---|---|
| **Card catalog** | ⚠️ Partial | `lib/cards.ts` — a plain list of cards (`type`, `combo`, `name`). The current cards are a first draft |
| **Styling** | ✅ Done | Tailwind + DaisyUI |
| **Game logic** | ✅ Done | `lib/game.ts` and `lib/gameState.ts` |
| **Game pages** | ⚠️ Partial | Setup, and the play screen up to starting an attempt. The attempt, result and game over are placeholders |
| **Game components** | ⚠️ Partial | Setup, scoreboard, piles, trick, draw and stop. The attempt and end-of-game components don't exist |

---

## Phase 1 — Game State & Core Logic (foundation, no UI)

**Goal:** Implement all game logic in isolation. Every component built later depends on this.

> **`PHASE_1_FINAL.md` is the authority for this phase.** What follows is the roadmap-level summary; the full contracts, state shape, and 27 test cases live there.

**Architecture decisions:** local-only, one shared device. Game state is a Zustand store persisted to `localStorage`. There is no database and no sign-in. Cards live in `lib/cards.ts` and are snapshotted into the decks at `startGame`; nothing is async.

### 1. `lib/cards.ts` — the card catalog

- `getCards()` — returns every `RouletteCard` in the file. Synchronous. Called once, at game start.

### 2. `lib/game.ts` — pure functions (no React, no I/O, no `Math.random`)

The RNG is injected as a `rng: () => number` parameter so reshuffles and combo chains are deterministically testable.

- `shuffle(items, rng)` — Fisher-Yates, returns a new array
- `buildDecks(cards, rng)` — split the catalog into **four independent per-type piles** (TRICK / STYLE / FINISH / WEIRD), each with its own draw + discard
- `drawCard(decks, type, rng)` — draw from one type's pile; reshuffles that type's discard when its draw pile empties; returns `card: null` when both are empty
- `discardTrick(decks, trick)` — move a finished trick into the matching per-type discards
- `drawableTypes(trick)` — legal next draws. **Never more than two**: same type again (combo only) or the next type. Types cannot be skipped
- `availableTypes(trick, decks)` — `drawableTypes` minus any exhausted pile
- `groupByType(trick)` — grouping for `TrickSequence` / `ComboStack`
- `calculateScore(cardCount)` — points = number of cards drawn
- `hasReachedGoal(players, goal)` — detects the end-game trigger
- `getWinners(players)` — highest score; returns multiple ids on a tie

### 3. `lib/gameState.ts` — Zustand store

- `players` / `turnOrder` / `currentPlayerId` / `round`
- `decks` — `Record<CardType, { draw, discard }>`
- `trick` — **one flat array in draw order**, combo cards included. Everything else (card count, points, attempts, which types are drawable, combo-active, empty slots) derives from it
- `phase`: `SETUP → DRAW → ATTEMPT → RESULT → GAME_OVER`
- `attemptsRemaining` — set to trick size on entering ATTEMPT
- `lastResult` — what the RESULT screen displays
- `endgame` — `null | { triggeredBy, stage: 'FINISHING_ROUND' | 'FINAL_ROUND' }`
- `past` — snapshot stack for undo (cap 10, not persisted)
- Actions: `startGame(names, goal, cards)`, `draw(type)`, `stopAndAttempt()`, `resolveAttempt(success)`, `nextTurn()`, `undo()`, `resetGame()`

### 4. `lib/game.test.ts` — full unit coverage

Phase 1 has no UI, so it is entirely unit-testable and should be entirely unit-tested before any component is written. See `PHASE_1_FINAL.md` §10.

> **Changed from the original draft of this plan:** one deck → four per-type decks; `currentTrick` + step-index + locked-steps → a single flat `trick` array; `isEndGame` boolean → a two-stage `endgame` object (rules.md requires *finish this round*, then *one final round*); `shouldEndGame` → `hasReachedGoal`; `NEXT_TURN` dropped from the phase enum (it's a transition, not a state). `resolveCombos` and `buildTrick` are gone — with the flat array, combo chaining and order validation are both derivations of `drawableTypes`. `getRemainingTurns` is now the `turnsLeftInGame` selector.

---

## Phase 2 — Core Game Page UI

**Goal:** Build the playable game screen with card drawing and trick display.

### 3. `Scoreboard` — Persistent top bar

- Displays all players with scores
- Highlights current player
- Shows game goal

### 4. `DeckCounter` — per-type pile counts

- Small display in top bar (per UI-UX-DESIGN.md)
- ⚠️ **Needs a design decision:** there are four independent piles, not one. Either show four compact per-type counts (colour-coded), or show only the pile currently in play. Fed by the `pileCounts` selector.

### 5. `ActivePlayerCard` + `SpectatorCards`

- Player card list below scoreboard
- **Active player**: thick colored border + bright background
- **Spectators**: reduced opacity (~60%), no special border

### 6. `TrickSequence` — Horizontal trick display

- Cards laid out left-to-right
- Color-coded by type: TRICK=blue, STYLE=green, FINISH=amber, WEIRD=purple
- Empty slots shown as dashed placeholders

### 7. `ComboStack` — Mini cards under a type slot

- Stacked with slight visual offset
- Handles infinite combo stacks

### 8. `DrawCardButton` — up to two draw options

- Driven by `availableTypes()`, which returns at most two: **"Draw \<NEXT TYPE\>"** and, only while a combo is live, **"Draw another \<SAME TYPE\>"**
- Reveals the card with a **flip animation**
- Disabled during ATTEMPT/RESULT phases; hidden entirely when `availableTypes()` is empty (the trick is forced to an attempt)

### 9. `StopAndAttemptButton` — "Stop & Attempt"

- Always visible after first card is drawn
- Switches game to ATTEMPT phase

---

## Phase 3 — Attempt & Result Phase

**Goal:** Allow the player to attempt the trick and advance turns.

### 10. `AttemptResultButtons` — Success / Failure

- Two large, clearly styled buttons
- Visual feedback on press
- Triggers score update and phase transition

### 11. `NextTurnButton` — manual advance

- Shows countdown timer fallback
- Advances to next player

### 12. `EndGameModal` — bold overlay

- Announces final round
- Explains remaining turns per player
- Shown when goal is reached (end-game round begins)

---

## Phase 4 — Game Setup

**Goal:** Let players join and configure the game before it starts.

### 13. `PlayerJoinForm` — name input + "Add Player"

- Simple text field + button
- List of added players shown below
- Remove capability per player

### 14. Goal Score Picker

- Select or input: 100, 500, or custom
- Required before game can start

### 15. Game Start

- "Start Game" button
- Transitions SETUP → DRAW phase
- `startGame(names, goal, getCards())` snapshots the cards into the four piles. The catalog is not read again for the rest of the game
- Blocked if the catalog has zero TRICK cards

---

## Phase 5 — Polish & Refinement

**Goal:** Visual polish, responsiveness, and edge-case handling.

### 16. `FlipAnimation` — reusable CSS transition

- Card flip face-up when drawn
- Can be extracted as a shared animation component

### 17. Card Back Design

- Face-down visual for the draw pile
- Consistent design, visible during DRAW phase

### 18. Responsive Layout

- Single-screen layout optimized for dynamic player counts
- Works on various viewport sizes

### 19. Color Coding (finalized)

| Type | Color |
|---|---|
| TRICK | Blue |
| STYLE | Green |
| FINISH | Amber |
| WEIRD | Purple |

---

## Recommended Starting Order

1. **`lib/game.ts`** + **`lib/game.test.ts`** — pure functions with a seeded RNG, tested green before anything imports them
2. **`lib/gameState.ts`** — the store on top; get the state machine right before any UI depends on it
3. **`Scoreboard`** — simplest component; gives early visual confirmation of the layout direction
4. **`GamePage`** scaffold — wire scoreboard and placeholder sections together
5. **`TrickSequence` + `ComboStack`** — the core visual feedback during play
6. **`DrawCardButton` + `StopAndAttemptButton`** — the primary interaction loop
7. **`AttemptResultButtons` + `NextTurnButton`** — complete one full trick cycle
8. **`EndGameModal` + `PlayerJoinForm` + Goal picker** — edge cases and setup
9. **Polish, animations, responsive** — final layer

---

*Design decisions are settled (see UI-UX-DESIGN.md). This plan bridges the gap between the design and the implementation.*
