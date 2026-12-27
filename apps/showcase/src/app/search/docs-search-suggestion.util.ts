/** Accepts one insertion, deletion, replacement or adjacent transposition. */
export const isNearTitle = (query: string, title: string): boolean => {
  if (query === title || Math.abs(query.length - title.length) > 1) {
    return false;
  }

  let i = 0;

  while (i < query.length && query[i] === title[i]) {
    i += 1;
  }

  if (query.length !== title.length) {
    return query.length < title.length ? query.slice(i) === title.slice(i + 1) : query.slice(i + 1) === title.slice(i);
  }

  return (
    query.slice(i + 1) === title.slice(i + 1) ||
    (query[i] === title[i + 1] && query[i + 1] === title[i] && query.slice(i + 2) === title.slice(i + 2))
  );
};
