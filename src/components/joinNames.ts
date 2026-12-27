const LIST = new Intl.ListFormat('en');

/** "Ana", "Ana and Ben", or "Ana, Ben, and Cleo". */
export function joinNames(names: string[]): string {
  return LIST.format(names);
}
