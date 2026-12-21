import { z } from 'zod';

if (z.ZodType.prototype && !('~standard' in z.ZodType.prototype)) {
  Object.defineProperty(z.ZodType.prototype, '~standard', {
    get() {
      return {
        version: 1,
        vendor: 'zod',
        validate: (value: unknown) => {
          const result = this.safeParse(value);
          if (result.success) {
            return { value: result.data };
          }
          return {
            issues: result.error.issues.map((issue: any) => ({
              message: issue.message,
              path: issue.path,
            })),
          };
        },
      };
    },
    configurable: true,
  });
}
