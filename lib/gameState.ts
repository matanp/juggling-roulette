/**
 * Zustand store for Juggling Roulette.
 *
 * Holds game state, calls game.ts pure functions, persists via localStorage,
 * and handles undo with a snapshot stack (not persisted).
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { CardType, RouletteCard } from './cards';
import {
  buildDecks,
  drawCard,
  discardTrick,
  availableTypes,
  calculateScore,
  hasReachedGoal,
  Player,
  Decks,
} from './game';

// ---- State shape (per Phase 1, §3.2) ----

export type Phase = 'SETUP' | 'DRAW' | 'ATTEMPT' | 'RESULT' | 'GAME_OVER';

export interface Endgame {
  triggeredBy: string;
  stage: 'FINISHING_ROUND' | 'FINAL_ROUND';
}

export interface TurnResult {
  playerId: string;
  cardCount: number;
  success: boolean;
  points: number;
}

/** Snapshot structure for undo (same as store minus the past field). */
interface Snapshot {
  phase: Phase;
  players: Player[];
  turnOrder: string[];
  currentPlayerId: string;
  round: number;
  decks: Decks;
  trick: RouletteCard[];
  attemptsRemaining: number;
  lastResult: TurnResult | null;
  goal: number;
  endgame: Endgame | null;
}

// ---- Empty defaults ----

const EMPTY_DECKS: Decks = {
  TRICK: { draw: [], discard: [] },
  STYLE: { draw: [], discard: [] },
  FINISH: { draw: [], discard: [] },
  WEIRD: { draw: [], discard: [] },
};

// ---- Store interface ----

export interface GameStateStore {
  // Core state (per §3.2)
  phase: Phase;
  players: Player[];
  turnOrder: string[];
  currentPlayerId: string;
  round: number;
  decks: Decks;
  trick: RouletteCard[];
  attemptsRemaining: number;
  lastResult: TurnResult | null;
  goal: number;
  endgame: Endgame | null;

  // Undo (not persisted)
  past: Snapshot[];

  // ---- Actions ----
  startGame: (names: string[], goal: number, cards: RouletteCard[]) => void;
  draw: (type: CardType) => void;
  stopAndAttempt: () => void;
  resolveAttempt: (success: boolean) => void;
  nextTurn: () => void;
  undo: () => void;
  resetGame: () => void;
}

// ---- Snapshot helpers ----

function takeSnapshot(state: GameStateStore): Snapshot {
  return {
    phase: state.phase,
    players: state.players,
    turnOrder: state.turnOrder,
    currentPlayerId: state.currentPlayerId,
    round: state.round,
    decks: state.decks,
    trick: state.trick,
    attemptsRemaining: state.attemptsRemaining,
    lastResult: state.lastResult,
    goal: state.goal,
    endgame: state.endgame,
  };
}

// ---- Store ----

export const useGameStore = create<GameStateStore>()(
  persist(
    (set, get) => ({
      // Initial values (empty)
      phase: 'SETUP',
      players: [],
      turnOrder: [],
      currentPlayerId: '',
      round: 1,
      decks: { ...EMPTY_DECKS } as Decks,
      trick: [],
      attemptsRemaining: 0,
      lastResult: null,
      goal: 100,
      endgame: null,
      past: [],

      // ---- startGame ----
      startGame: (names: string[], goal: number, cards: RouletteCard[]) => {
        // Validation
        if (names.length < 1) {
          throw new Error('Must have at least 1 player');
        }
        if (goal <= 0) {
          throw new Error('Goal must be positive');
        }
        const trickCards = cards.filter((c) => c.type === 'TRICK');
        if (trickCards.length === 0) {
          throw new Error('Catalog must contain at least one TRICK card');
        }

        const players: Player[] = names.map((name, index) => ({
          // Unique within the game, which is all that's needed. crypto.randomUUID()
          // would fail on a phone opening the game over plain HTTP.
          id: `player-${index + 1}`,
          name,
          score: 0,
        }));
        const turnOrder = players.map((p) => p.id);
        const decks = buildDecks(cards, Math.random);

        set({
          phase: 'DRAW',
          players,
          turnOrder,
          currentPlayerId: players[0].id,
          round: 1,
          decks,
          trick: [],
          attemptsRemaining: 0,
          lastResult: null,
          goal,
          endgame: null,
          past: [],
        });
      },

      // ---- draw(type) ----
      draw: (type: CardType) => {
        const state = get();
        if (state.phase !== 'DRAW') return;
        const avail = availableTypes(state.trick, state.decks);
        if (!avail.includes(type)) return;

        // Push snapshot for undo (cap at 10)
        const newPast = [...state.past, takeSnapshot(state)].slice(-10);

        const result = drawCard(state.decks, type, Math.random);
        if (result.card === null) return; // exhausted pile, no-op

        const newTrick = [...state.trick, result.card];
        const newAvail = availableTypes(newTrick, result.decks);

        // Auto-transition to ATTEMPT if no further draws possible
        if (newAvail.length === 0) {
          set({
            decks: result.decks,
            trick: newTrick,
            phase: 'ATTEMPT',
            attemptsRemaining: newTrick.length,
            past: newPast,
          });
        } else {
          set({ decks: result.decks, trick: newTrick, past: newPast });
        }
      },

      // ---- stopAndAttempt ----
      stopAndAttempt: () => {
        const state = get();
        if (state.phase !== 'DRAW') return;
        if (state.trick.length < 1) return;

        const newPast = [...state.past, takeSnapshot(state)].slice(-10);

        set({
          phase: 'ATTEMPT',
          attemptsRemaining: state.trick.length,
          past: newPast,
        });
      },

      // ---- resolveAttempt ----
      resolveAttempt: (success: boolean) => {
        const state = get();
        if (state.phase !== 'ATTEMPT') return;

        // Snapshot before the attempt for undo
        const newPast = [...state.past, takeSnapshot(state)].slice(-10);

        // A failure with attempts left keeps the turn going
        if (!success && state.attemptsRemaining > 1) {
          set({ attemptsRemaining: state.attemptsRemaining - 1, past: newPast });
          return;
        }

        const cardCount = state.trick.length;
        let points = 0;
        let newPlayers: Player[];

        if (success) {
          points = calculateScore(cardCount);
          newPlayers = state.players.map((p) =>
            p.id === state.currentPlayerId
              ? { ...p, score: p.score + points }
              : p,
          );
        } else {
          newPlayers = state.players;
        }

        const turnResult: TurnResult = {
          playerId: state.currentPlayerId,
          cardCount,
          success,
          points,
        };

        // Check endgame trigger
        let newEndgame = state.endgame;
        if (newEndgame === null && hasReachedGoal(newPlayers, state.goal)) {
          newEndgame = {
            triggeredBy: state.currentPlayerId,
            stage: 'FINISHING_ROUND',
          };
        }

        set({
          players: newPlayers,
          attemptsRemaining: 0,
          lastResult: turnResult,
          phase: 'RESULT',
          endgame: newEndgame,
          past: newPast,
        });
      },

      // ---- nextTurn ----
      nextTurn: () => {
        const state = get();
        if (state.phase !== 'RESULT') return;

        const newPast = [...state.past, takeSnapshot(state)].slice(-10);

        // Step 1: discard trick
        const newDecks = discardTrick(state.decks, state.trick);

        // Step 2: find next player
        const currentIndex = state.turnOrder.indexOf(state.currentPlayerId);
        const nextIndex = (currentIndex + 1) % state.turnOrder.length;

        // Step 3: check round boundary
        let newRound = state.round;
        let newEndgame: Endgame | null = state.endgame;

        if (nextIndex === 0) {
          // Round wraps
          if (newEndgame === null) {
            newRound++;
          } else if (newEndgame.stage === 'FINISHING_ROUND') {
            newRound++;
            newEndgame = { ...newEndgame, stage: 'FINAL_ROUND' };
          } else if (newEndgame.stage === 'FINAL_ROUND') {
            // Game over — stop here
            set({
              decks: newDecks,
              trick: [],
              attemptsRemaining: 0,
              phase: 'GAME_OVER',
              past: newPast,
            });
            return;
          }
        }

        const nextPlayerId = state.turnOrder[nextIndex];

        // Step 4: advance
        set({
          decks: newDecks,
          trick: [],
          attemptsRemaining: 0,
          currentPlayerId: nextPlayerId,
          round: newRound,
          endgame: newEndgame,
          phase: 'DRAW',
          past: newPast,
        });
      },

      // ---- undo ----
      undo: () => {
        const state = get();
        if (state.past.length === 0) return;

        const snapshot = state.past[state.past.length - 1];
        const newPast = state.past.slice(0, -1);

        set({
          ...snapshot,
          past: newPast,
        });
      },

      // ---- resetGame ----
      resetGame: () => {
        set({
          phase: 'SETUP',
          players: [],
          turnOrder: [],
          currentPlayerId: '',
          round: 1,
          decks: { ...EMPTY_DECKS },
          trick: [],
          attemptsRemaining: 0,
          lastResult: null,
          goal: 100,
          endgame: null,
          past: [],
        });
        // Clear persisted state directly
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('juggling-roulette');
        }
      },
    }),
    {
      name: 'juggling-roulette',
      version: 1,
      // Never persist undo history
      partialize: (s) => ({
        phase: s.phase,
        players: s.players,
        turnOrder: s.turnOrder,
        currentPlayerId: s.currentPlayerId,
        round: s.round,
        decks: s.decks,
        trick: s.trick,
        attemptsRemaining: s.attemptsRemaining,
        lastResult: s.lastResult,
        goal: s.goal,
        endgame: s.endgame,
      }),
      storage: createJSONStorage(() => localStorage),
      // The page calls rehydrate() after it mounts, to avoid an SSR mismatch
      skipHydration: true,
    },
  ),
);
