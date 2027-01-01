import 'dotenv/config';
import { z } from 'zod';

const optional = z.preprocess((value) => (value === '' ? undefined : value), z.string().optional());
const flag = z.preprocess((value) => (value === '' ? undefined : value), z.enum(['true', 'false']).optional());
const secret = z.string().min(1);

const schema = z.object({
  NODE_ENV: z.preprocess((value) => value || 'development', z.enum(['development', 'production', 'test'])),
  PORT: z.preprocess((value) => value || 5000, z.coerce.number().int().positive()),
  POSTGRES_DB: z.string().min(1),
  CLIENT_URL: z.url(),
  SECRET_KEY_ONE: secret,
  SECRET_KEY_TWO: secret,
  JWT_TOKEN: secret,
  SENDER_EMAIL: optional,
  SENDER_EMAIL_PASSWORD: optional,
  SMTP_HOST: optional,
  SMTP_PORT: z.preprocess((value) => value || 587, z.coerce.number().int().positive()),
  RESEND_API_KEY: optional,
  RESEND_API_URL: z.preprocess((value) => value || 'https://api.resend.com/emails', z.url()),
  ALLOW_PRIVATE_TARGETS: flag,
  HEARTBEAT_RETENTION_DAYS: z.preprocess((value) => value || 0, z.coerce.number().int().min(0))
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Invalid settings. Check backend/.env or the host's environment:\n${problems.join('\n')}`);
}

const env = parsed.data;

export const config = {
  ...env,
  // Browsers send an origin without a trailing slash, so a pasted one would never match.
  CLIENT_URL: env.CLIENT_URL.replace(/\/+$/, ''),
  isProduction: env.NODE_ENV === 'production',
  /** Checks run from this machine, so on a shared host they must not reach its private network. */
  allowPrivateTargets: env.ALLOW_PRIVATE_TARGETS
    ? env.ALLOW_PRIVATE_TARGETS === 'true'
    : env.NODE_ENV !== 'production'
};
