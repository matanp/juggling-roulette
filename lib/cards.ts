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
    { id: 't1', name: 'Cascade', type: 'TRICK', combo: true },
    { id: 't2', name: 'Reverse cascade', type: 'TRICK', combo: true },
    { id: 't3', name: 'Half shower', type: 'TRICK', combo: true },
    { id: 't4', name: 'Columns', type: 'TRICK', combo: true },
    { id: 't5', name: '423', type: 'TRICK', combo: true },
    { id: 't6', name: 'Shower', type: 'TRICK', combo: false },
    { id: 't7', name: 'Tennis', type: 'TRICK', combo: false },
    { id: 't8', name: '441', type: 'TRICK', combo: false },
    { id: 't9', name: '531', type: 'TRICK', combo: false },
    { id: 't10', name: 'Two in one hand', type: 'TRICK', combo: false },
    { id: 't11', name: 'Yo-yo', type: 'TRICK', combo: false },
    { id: 't12', name: 'Box', type: 'TRICK', combo: false },
    { id: 't13', name: 'Windmill', type: 'TRICK', combo: false },
    { id: 't14', name: 'Chops', type: 'TRICK', combo: false },
    { id: 't15', name: 'Mills Mess', type: 'TRICK', combo: false },
    { id: 't16', name: "Burke's Barrage", type: 'TRICK', combo: false },

    // STYLE cards
    { id: 's1', name: 'Eyes on the ceiling', type: 'STYLE', combo: true },
    { id: 's2', name: 'Swaying side to side', type: 'STYLE', combo: true },
    { id: 's3', name: 'Poker face', type: 'STYLE', combo: true },
    { id: 's4', name: 'Backcrosses', type: 'STYLE', combo: false },
    { id: 's5', name: 'Under the leg', type: 'STYLE', combo: false },
    { id: 's6', name: 'Overhead', type: 'STYLE', combo: false },
    { id: 's7', name: 'Claw catches', type: 'STYLE', combo: false },
    { id: 's8', name: 'Penguin catches', type: 'STYLE', combo: false },
    { id: 's9', name: 'As high as you can', type: 'STYLE', combo: false },
    { id: 's10', name: 'As low as you can', type: 'STYLE', combo: false },
    { id: 's11', name: 'In slow motion', type: 'STYLE', combo: false },
    { id: 's12', name: 'Kneeling', type: 'STYLE', combo: false },
    { id: 's13', name: 'On one foot', type: 'STYLE', combo: false },
    { id: 's14', name: 'Turning in a slow circle', type: 'STYLE', combo: false },

    // FINISH cards
    { id: 'f1', name: 'Shout "ta-da!"', type: 'FINISH', combo: true },
    { id: 'f2', name: 'Freeze for three seconds', type: 'FINISH', combo: true },
    { id: 'f3', name: 'Take a deep bow', type: 'FINISH', combo: true },
    { id: 'f4', name: 'Catch the last ball behind your back', type: 'FINISH', combo: false },
    { id: 'f5', name: 'Catch the last ball under your leg', type: 'FINISH', combo: false },
    { id: 'f6', name: 'Catch the last ball on the back of your hand', type: 'FINISH', combo: false },
    { id: 'f7', name: 'Catch the last ball with your eyes closed', type: 'FINISH', combo: false },
    { id: 'f8', name: 'Catch the last ball on your foot', type: 'FINISH', combo: false },
    { id: 'f9', name: 'Catch every ball in one hand', type: 'FINISH', combo: false },
    { id: 'f10', name: 'Clap twice before the last catch', type: 'FINISH', combo: false },
    { id: 'f11', name: 'Spin all the way around under the last throw', type: 'FINISH', combo: false },
    { id: 'f12', name: 'Throw the last ball to someone else', type: 'FINISH', combo: false },

    // WEIRD cards
    { id: 'w1', name: 'Start with your weaker hand', type: 'WEIRD', combo: true },
    { id: 'w2', name: 'The group claps a beat, throw to it', type: 'WEIRD', combo: true },
    { id: 'w3', name: 'Balance something on your head', type: 'WEIRD', combo: true },
    { id: 'w4', name: 'Swap a ball for a shoe', type: 'WEIRD', combo: false },
    { id: 'w5', name: 'Swap a ball for something soft the group picks', type: 'WEIRD', combo: false },
    { id: 'w6', name: 'Sing "Happy Birthday"', type: 'WEIRD', combo: false },
    { id: 'w7', name: 'Say the alphabet backwards', type: 'WEIRD', combo: false },
    { id: 'w8', name: 'Commentate like a sports announcer', type: 'WEIRD', combo: false },
    { id: 'w9', name: 'Tell the group a joke', type: 'WEIRD', combo: false },
    { id: 'w10', name: 'Answer questions from the group', type: 'WEIRD', combo: false },
    { id: 'w11', name: 'Stand back to back with another player', type: 'WEIRD', combo: false },
    { id: 'w12', name: 'Name a different animal on every throw', type: 'WEIRD', combo: false },
  ];
}
