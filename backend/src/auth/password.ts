import { compare, hash } from 'bcryptjs';

const ROUNDS = 10;

export const hashPassword = (password: string) => hash(password, ROUNDS);

// Compared against when the account does not exist, so both cases take the same time.
const unusedHash = hashPassword('unused');

export async function passwordMatches(password: string, hashed: string | undefined): Promise<boolean> {
  const matches = await compare(password, hashed ?? (await unusedHash));
  return matches && hashed !== undefined;
}
