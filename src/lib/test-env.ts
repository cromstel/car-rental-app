/**
 * "Is this process a test run?" — one answer for the whole codebase.
 *
 * The check used to be spelled `process.env.NODE_ENV !== 'test'` inline
 * wherever it was needed (see `lib/notifications/push.ts`), which meant
 * every call site had to decide for itself what counted as a test. They
 * did not all agree: Vitest sets `NODE_ENV` to `test` **only if it is not
 * already set**, and it also sets `VITEST=true` and `TEST=true`, so a
 * suite started with `NODE_ENV=production vitest run` is a test run in
 * every sense that matters while looking like production to a
 * `NODE_ENV`-only check.
 *
 * **Production wins over everything.** If `NODE_ENV` is `production`
 * this is not a test run, whatever else is in the environment: a
 * production box that happens to carry a stray `VITEST` variable must
 * still log its errors, and a suite deliberately run with production
 * semantics must still behave like production (the email and SMS
 * transports already branch on `NODE_ENV === 'production'` and throw
 * instead of using their console stubs).
 */
export const isTestEnvironment = (): boolean => {
  if (process.env.NODE_ENV === 'production') return false;
  return (
    process.env.NODE_ENV === 'test' || process.env.VITEST === 'true' || process.env.TEST === 'true'
  );
};
