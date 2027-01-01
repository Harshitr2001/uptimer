import { z } from 'zod';

/** No length rules here: accounts from before the password rule have shorter passwords. */
export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username or email.'),
  password: z.string().min(1, 'Enter your password.')
});

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(4, 'Use at least 4 characters.')
    .max(20, 'Use at most 20 characters.')
    .regex(/^\w+$/, 'Use only letters, numbers and underscores.'),
  email: z.email('Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters.').max(72, 'Use at most 72 characters.')
});

/** Only paths on this site, so a link cannot send a visitor elsewhere after the login. */
export const safeNextPath = (next: string | null | undefined): string =>
  next && /^\/(?![/\\])/.test(next) ? next : '/status';
