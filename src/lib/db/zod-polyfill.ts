import { z } from 'zod';

declare module 'zod' {
  interface ZodType {
    '~standard': {
      version: 1;
      vendor: 'zod';
      validate(value: unknown): { value: unknown } | { issues: readonly { message: string; path?: readonly (string | number)[]; }[] };
    };
  }
}

const standardProp = {
  version: 1,
  vendor: 'zod',
  validate(value: unknown) {
    const result = (this as any).safeParse(value);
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

const polyfillZod = (target: any) => {
  if (target && target.prototype) {
    try {
      Object.defineProperty(target.prototype, '~standard', {
        get() {
          return standardProp;
        },
        configurable: true,
      });
    } catch {}
  }
};

polyfillZod(z.ZodType);
polyfillZod(z.ZodObject);
polyfillZod(z.ZodEffects);
polyfillZod(z.ZodString);
polyfillZod(z.ZodNumber);
polyfillZod(z.ZodBoolean);
polyfillZod(z.ZodEnum);
polyfillZod(z.ZodOptional);
polyfillZod(z.ZodDefault);
polyfillZod(z.ZodArray);
polyfillZod(z.ZodRecord);
polyfillZod(z.ZodNullable);
