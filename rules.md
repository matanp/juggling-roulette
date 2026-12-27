# Juggling Roulette

## Overview

Juggling Roulette is a group card game in which players take turns building a juggling trick by drawing cards from a deck, then attempting to perform that trick. The more cards a player draws, the more difficult their trick will be — and the more points they can earn on success.

Players draw cards one at a time, in the following order: **TRICK → STYLE → FINISH → WEIRD**. After a trick is complete, the player gets a number of attempts equal to the number of cards drawn to perform it. Success earns the player a number of points equal to the number of cards drawn. Failure earns zero.

## Card Types

Each card has a **type** and a **name** (e.g. "423", "backcrosses").

| Type | Description |
|---|---|
| **TRICK** | The base juggling trick. Must be the first card drawn. |
| **STYLE** | Modifies *how* the trick is performed. Drawn second (optional). |
| **FINISH** | Describes *how* the trick must be ended. Drawn third (optional). |
| **WEIRD** | A miscellaneous modifier that shakes up the trick. Drawn fourth (optional). |

## Components

The deck is separated **by type into four independent piles** — TRICK, STYLE, FINISH, and WEIRD. A player drawing a STYLE card always draws from the STYLE pile, so the card they get is random *within its type* but its type is never a surprise.

Each of the four types has:

- A draw pile (face-down)
- A discard pile (face-up)

## Setup

- Separate the cards by type into four piles: TRICK, STYLE, FINISH, WEIRD.
- Shuffle each pile independently and place it face-down to form that type's draw pile.
- All four discard piles start empty.
- Choose a predetermined goal score (e.g. 100 or 500 points). This is the score a player must reach to trigger the end-game. All players use the same goal.

## A Player's Turn

1. **Build the trick**

   Draw cards one at a time from the top of the draw pile **of the type currently due**. Cards are **random** — the player does not choose which card they get, and the type is fixed by the sequence, not chosen.

   - The **first** card *must* be a **TRICK** card.
   - After that, the player may **optionally** draw a **STYLE** card.
   - Having drawn a STYLE card, they may then optionally draw a **FINISH** card.
   - Having drawn a FINISH card, they may then optionally draw a **WEIRD** card.

   At any point after drawing the TRICK card, the player may choose **not** to draw another card. Doing so completes their trick.

   **Types cannot be skipped.** The sequence is strict: declining a type doesn't advance you to the next one, it ends your trick. A player who stops before drawing a FINISH card can never draw a WEIRD card that turn — a WEIRD card requires a FINISH card before it, which requires a STYLE card before *that*. So every trick is a **prefix** of TRICK → STYLE → FINISH → WEIRD.

   After each card, the player has exactly three options: draw the **next** type in the sequence, draw the **same** type again (combo only — see below), or **stop and attempt**. Stopping is always available once the TRICK card is down.

2. **Combos**

   If a drawn card has the **combo** property, the player **may** draw one additional card of the **same type** and add it to the trick. This is optional, like every draw after the TRICK card.

   A same-type draw is only available **immediately after** a combo card. If the card just drawn is not a combo, that type is closed — the player may only advance to the next type or stop.

   **Combos can chain indefinitely.** If the extra card is *also* a combo, it unlocks another optional same-type draw. There is no cap.

3. **Attempt the trick**

   The player has a number of attempts equal to the total number of cards in their trick (including combo cards). They may stop as soon as one attempt succeeds.

   - **If they succeed on at least one attempt:** they score **N points**, where N is the total number of cards in their trick.
   - **If they fail all N attempts:** they score **0 points**. (No penalty.)

4. **End of turn**

   All cards drawn during this trick (TRICK + STYLE + FINISH + WEIRD, including combos) go to the **discard pile of their own type**.

## Deck Management

Each type operates as its own **closed pool** of cards. Cards never move between types.

- If a **draw pile** empties, reshuffle **that type's discard pile** to form a fresh draw pile for that type. The cards are randomized on reshuffle.
- Cards only re-enter play via this reshuffle.
- If a type's draw pile *and* discard pile are both empty — every card of that type is in the trick currently being built — no card of that type can be drawn. Since types cannot be skipped, the player's trick ends there and they attempt what they have.

## End of the Game

When any player reaches or exceeds the **predetermined goal score**, the game enters the **end-game round**:

1. The current round finishes normally. This means every player who hasn't taken a turn yet during this round gets a turn.
2. After the current round, **one final round** is played — every player gets exactly one more turn.
3. After this final round ends, the game stops. The player with the **highest total score** wins. All players will have completed the same number of turns. If two or more players tie for the highest score, they **share the win**.

## Quick Reference

| Rule | Detail |
|---|---|
| Piles | Four independent type piles (TRICK/STYLE/FINISH/WEIRD), each with its own draw + discard |
| First card | Must be TRICK |
| Subsequent cards | Optional, but strictly in TRICK → STYLE → FINISH → WEIRD order — **no skipping**. Declining a type ends the trick |
| Combos | Optional same-type re-draw, available only right after a combo card; chains indefinitely |
| Points for success | Equal to number of cards in the trick |
| Attempts | Equal to number of cards in the trick — succeed on any one = score |
| Failure | Score 0 points |
| Discard | All drawn cards go to their own type's discard after turn |
| Reshuffle | When a type's draw pile empties, shuffle that type's discard back into it |
| Goal score | Predetermined target; when reached, end-game round begins |
| End-game | Finish current round + one final round (all players get equal turns) |
