import { defineConfig } from 'vitest/config';

const database = process.env.TEST_DATABASE_URL ?? 'postgres://127.0.0.1:5432/uptimer_test';
if (!/test/.test(new URL(database).pathname)) {
  throw new Error('The tests empty their database, so its name must contain "test".');
}

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    env: {
      NODE_ENV: 'test',
      POSTGRES_DB: database,
      CLIENT_URL: 'http://localhost:3001',
      SECRET_KEY_ONE: 'test-one',
      SECRET_KEY_TWO: 'test-two',
      JWT_TOKEN: 'test-token',
      // Empty values win over a local .env, so tests never send real mail.
      SENDER_EMAIL: '',
      SENDER_EMAIL_PASSWORD: '',
      SMTP_HOST: '',
      RESEND_API_KEY: '',
      ALLOW_PRIVATE_TARGETS: 'true',
      HEARTBEAT_RETENTION_DAYS: '30'
    }
  }
});
