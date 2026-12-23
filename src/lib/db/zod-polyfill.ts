import { z } from 'zod';

declare module 'zod' {
  interface ZodType {
    '~standard': {
      version: 1;
      vendor: 'zod';
      validate(value: unknown): { value: unknown } | { issues: readonly { message: string; path?: readonly (string | number)[]; }[] };
    };
    '_zod': {
      def: unknown;
    };
  }
}

try {
  const standardProp = {
    version: 1,
    vendor: 'zod',
    validate(value: unknown) {
      const target = this;
      if (!target || typeof (target as any).safeParse !== 'function') {
        return {
          issues: [{ message: 'Invalid input: not a Zod schema' }],
        };
      }
      const result = (target as z.ZodTypeAny).safeParse(value);
      if (!result.success) {
        return {
          issues: result.error.issues.map((issue: { message: string; path?: readonly (string | number)[] }) => ({
            message: issue.message,
            path: issue.path,
          })),
        };
      }
      return { value: result.data };
    },
  };

  const patchPrototype = (proto: any) => {
    if (proto && typeof proto === 'object') {
      Object.defineProperty(proto, '~standard', {
        get() {
          return standardProp;
        },
        configurable: true,
      });
      Object.defineProperty(proto, '_zod', {
        get() {
          if (!this || typeof (this as any)._def === 'undefined') {
            return { def: null, traits: new Set() };
          }
          return { def: (this as any)._def, traits: new Set(['$ZodError']) };
        },
        configurable: true,
      });
      Object.defineProperty(proto, '_def', {
        get() {
          return (this as any).__def || {};
        },
        configurable: true,
      });
    }
  };

  if (z.ZodType && z.ZodType.prototype) {
    patchPrototype(z.ZodType.prototype);
  }

  // Also patch common zod classes/prototypes directly if accessible
  ['ZodString', 'ZodNumber', 'ZodObject', 'ZodArray', 'ZodBoolean', 'ZodEnum', 'ZodEffects', 'ZodOptional', 'ZodNullable', 'ZodDefault', 'ZodType'].forEach((name) => {
    if ((z as any)[name] && (z as any)[name].prototype) {
      patchPrototype((z as any)[name].prototype);
    }
  });
} catch {
  // Ignored
}
