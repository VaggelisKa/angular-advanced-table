/** `aria-describedby` for the texts that are not blank. */
export const describedBy = (...texts: readonly (readonly [text: string, id: () => string])[]): string | null =>
  texts.flatMap(([text, id]) => (text.trim() ? id() : [])).join(' ') || null;
