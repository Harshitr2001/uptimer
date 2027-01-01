/** Parses a JSON string that came from the API. Broken or missing values are undefined. */
export const parseJson = (value: string | null | undefined): unknown => {
  if (!value) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Parses a JSON list, keeping only the items that pass the check. */
export const parseList = <T>(value: string | null | undefined, isItem: (item: unknown) => item is T): T[] => {
  const parsed = parseJson(value);
  return Array.isArray(parsed) ? parsed.filter(isItem) : [];
};

export const isString = (value: unknown): value is string => typeof value === 'string';
