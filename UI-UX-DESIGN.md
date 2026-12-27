# 🎰 Juggling Roulette — UI/UX Design

## Settled Decisions

| Decision | Settled |
|---|---|
| **Platform** | One screen, dynamic players (online-ready) |
| **Tone** | Safe / clean / functional |
| **Tech** | Flexible, existing scaffolding ok |
| **Turn visibility** | Active player highlighted + spectators faded |
| **Card reveal** | "Draw a card" button + "Stop & Attempt" always visible |
| **Card animation** | Flip face-up |
| **Trick layout** | Horizontal sequence, combos as stacked cards with offset |
| **Scoreboard** | Persistent top bar |
| **Player management** | "Add Player" button |
| **Attempt result** | Success / Failure buttons + auto-advance |
| **Next turn** | Manual "Next Turn" button + countdown timer fallback |
| **End-game moment** | Bold modal overlay explaining remaining turns |
| **Deck counter** | "Deck: X / Discard: Y" in top bar |

---

## Unimplemented UI Components (from design tree)

These are the decisions made but not yet translated into code:

1. **ActivePlayerCard** — Card component showing the active player (thick colored border + bright background)
2. **SpectatorCards** — Player cards at reduced opacity (~60%), no border
3. **DrawCardButton** — Button to reveal the next card (flip animation)
4. **StopAndAttemptButton** — Always-visible button to end card draw and start attempt phase
5. **TrickSequence** — Horizontal card layout with combo stacks (offset mini-cards)
6. **ComboStack** — Mini cards stacked with slight visual offset under a type slot
7. **Scoreboard** — Top bar with all players, scores, and turn indicator
8. **PlayerJoinForm** — Simple name input + "Add Player"
9. **AttemptResultButtons** — "Success" / "Failure" selection with visual feedback
10. **NextTurnButton** — With countdown timer fallback
11. **EndGameModal** — Announces final round, explains remaining turns
12. **DeckCounter** — "Deck: X / Discard: Y" display
13. **FlipAnimation** — CSS/JS card flip transition

---

*Done — no further design decisions to make. Ready to implement.*
