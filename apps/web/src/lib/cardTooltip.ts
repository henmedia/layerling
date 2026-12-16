/** The tooltip of a card on the start page: the full name first, as the card cuts a long one (Discussion #2763), then what can be done with the card. */
export function cardTooltip(name: string, hint?: string | false): string {
  return hint ? `${name}\n${hint}` : name;
}
