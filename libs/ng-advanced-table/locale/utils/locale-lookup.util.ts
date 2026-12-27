/* RFC 4647 §2.1: language tags are not case sensitive. An exact key still wins, so that a registry
   holding two spellings of one id resolves the one the caller asked for. */
const findRegisteredId = (locales: Readonly<Record<string, unknown>>, candidate: string): string | null => {
  if (locales[candidate] !== undefined) {
    return candidate;
  }

  const folded = candidate.toLowerCase();

  return Object.keys(locales).find((id) => id.toLowerCase() === folded && locales[id] !== undefined) ?? null;
};

/**
 * RFC 4647 §3.4 lookup: an exact match wins, otherwise the id is truncated one subtag at a time, so
 * that `da-DK` resolves the registered `da` dictionary. Truncation skips a trailing singleton
 * subtag (`de-DE-u-co-phonebk` → `de-DE`), which is never a language match on its own.
 */
export const matchNatTableLocaleId = (locales: Readonly<Record<string, unknown>> | undefined, localeId: string): string | null => {
  if (!locales) {
    return null;
  }

  let candidate = localeId;

  while (candidate.length > 0) {
    const registeredId = findRegisteredId(locales, candidate);

    if (registeredId !== null) {
      return registeredId;
    }

    const lastSeparator = candidate.lastIndexOf('-');

    if (lastSeparator < 0) {
      return null;
    }

    candidate = candidate.slice(0, lastSeparator);

    const singletonAt = candidate.lastIndexOf('-');

    if (singletonAt >= 0 && candidate.length - singletonAt === 2) {
      candidate = candidate.slice(0, singletonAt);
    }
  }

  return null;
};
