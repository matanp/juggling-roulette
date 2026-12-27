/**
 * Card catalog.
 *
 * Phase 1: seeded sample (empty array is fine — startGame validates).
 * Phase 2: wired to return fetched cards.
 *
 * This is a plain data file — no Prisma, no fetch, no I/O.
 */

export type CardType = 'TRICK' | 'STYLE' | 'FINISH' | 'WEIRD';

/** Draw order. Index into this = "step". */
export const STEP_ORDER: readonly CardType[] = ['TRICK', 'STYLE', 'FINISH', 'WEIRD'] as const;

export interface RouletteCard {
  id: string;
  name: string;
  type: CardType;
  combo: boolean;
}

/**
 * Return the seeded card catalog for phase 1.
 * Phase 2 will replace this with a fetch call.
 */
export function getCards(): RouletteCard[] {
  return [
    // TRICK cards
    { id: 't1', name: 'Columns', type: 'TRICK', combo: false },
    { id: 't2', name: 'Cannon', type: 'TRICK', combo: false },
    { id: 't3', name: 'Cascade', type: 'TRICK', combo: false },
    { id: 't4', name: 'Shower', type: 'TRICK', combo: false },
    { id: 't5', name: 'Torpedo', type: 'TRICK', combo: true },
    { id: 't6', name: 'Flashback', type: 'TRICK', combo: false },
    { id: 't7', name: 'Dwell', type: 'TRICK', combo: true },
    { id: 't8', name: 'Backcross', type: 'TRICK', combo: false },

    // STYLE cards
    { id: 's1', name: 'One hand at a time', type: 'STYLE', combo: false },
    { id: 's2', name: 'Below the waist', type: 'STYLE', combo: false },
    { id: 's3', name: 'Cross-body', type: 'STYLE', combo: true },
    { id: 's4', name: 'Over the head', type: 'STYLE', combo: false },
    { id: 's5', name: 'Under the leg', type: 'STYLE', combo: false },
    { id: 's6', name: 'With eyes closed #1', type: 'STYLE', combo: true },
    { id: 's7', name: 'One hand at a time #2', type: 'STYLE', combo: false },

    // FINISH cards
    { id: 'f1', name: 'End in a cascade', type: 'FINISH', combo: false },
    { id: 'f2', name: 'End with a toss', type: 'FINISH', combo: false },
    { id: 'f3', name: 'End under a leg', type: 'FINISH', combo: false },
    { id: 'f4', name: 'End overhead', type: 'FINISH', combo: true },
    { id: 'f5', name: 'End in columns', type: 'FINISH', combo: false },
    { id: 'f6', name: 'Final flourish', type: 'FINISH', combo: false },

    // WEIRD cards
    { id: 'w1', name: 'Use fewer balls', type: 'WEIRD', combo: false },
    { id: 'w2', name: 'Use more balls', type: 'WEIRD', combo: false },
    { id: 'w3', name: 'Change hands mid-trick', type: 'WEIRD', combo: true },
    { id: 'w4', name: 'Add a ring', type: 'WEIRD', combo: false },
    { id: 'w5', name: 'Remove a ball', type: 'WEIRD', combo: false },
    { id: 'w6', name: 'Count the beats', type: 'WEIRD', combo: false },
    { id: 'w7', name: 'Call the pattern', type: 'WEIRD', combo: false },
  ];
}
