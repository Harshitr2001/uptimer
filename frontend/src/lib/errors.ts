import { CombinedGraphQLErrors } from '@apollo/client/errors';

const USER_ERRORS = ['BAD_USER_INPUT', 'NOT_FOUND', 'TOO_MANY_REQUESTS', 'UNAUTHENTICATED'];

export const errorCode = (error: unknown): string | undefined => {
  if (!CombinedGraphQLErrors.is(error)) return undefined;
  const code = error.errors[0]?.extensions?.code;
  return typeof code === 'string' ? code : undefined;
};

/** The server writes its messages for these codes for people. Anything else is internal. */
export const errorMessage = (error: unknown): string => {
  if (CombinedGraphQLErrors.is(error)) {
    return USER_ERRORS.includes(errorCode(error) ?? '')
      ? error.errors[0].message
      : 'Something went wrong on the server. Try again in a moment.';
  }
  return 'Could not reach the server. Check your connection and try again.';
};
