import { GraphQLError } from 'graphql';
import type { z } from 'zod';

const coded = (code: string, message: string) => new GraphQLError(message, { extensions: { code } });

export const unauthenticated = () => coded('UNAUTHENTICATED', 'Please log in again.');
export const badInput = (message: string) => coded('BAD_USER_INPUT', message);
export const notFound = (what: string) => coded('NOT_FOUND', `${what} not found.`);
export const tooManyRequests = () => coded('TOO_MANY_REQUESTS', 'Too many attempts. Please try again in a few minutes.');

/** Parses client input and turns the first problem into a readable error. */
export function parseInput<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw badInput(result.error.issues[0]?.message ?? 'Invalid input.');
  }
  return result.data;
}

export const errorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : String(error || 'Unknown error');
