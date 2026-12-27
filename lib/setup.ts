/**
 * Rules for the setup form. Pure functions, no React.
 */

/** Offered goals. A trick scores one point per card, so 10 makes a short game. */
export const GOAL_PRESETS = [10, 100, 500] as const;

export const MAX_GOAL = 9999;
export const MAX_NAME_LENGTH = 20;

/** A typed goal as a whole number from 1 to MAX_GOAL, or null if it isn't one. */
export function parseGoal(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const goal = Number(trimmed);
  return goal >= 1 && goal <= MAX_GOAL ? goal : null;
}

/** Tidy a typed name: no outer spaces, and single spaces inside. */
export function cleanName(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/** Whether a player already has this name, ignoring case and extra spaces. */
export function isNameTaken(name: string, players: string[]): boolean {
  const wanted = cleanName(name).toLowerCase();
  return players.some((player) => player.toLowerCase() === wanted);
}

/**
 * What still stops the game from starting, as a hint for the player, or null if it can start.
 * A name typed but not added counts, so that nobody is left out by accident.
 */
export function startBlocker(
  nameText: string,
  players: string[],
  goal: number | null,
): string | null {
  const typedName = cleanName(nameText);
  if (isNameTaken(typedName, players)) return 'Change or clear the name first.';
  if (typedName !== '') return `Add ${typedName} or clear the name first.`;
  if (players.length === 0) return 'Add at least one player.';
  if (goal === null) return `Enter a goal from 1 to ${MAX_GOAL}.`;
  return null;
}
