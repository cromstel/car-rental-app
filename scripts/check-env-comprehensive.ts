#!/usr/bin/env npx tsx
/**
 * Comprehensive Environment Variable Validation Script
 * Validates all required environment variables are present and correctly formatted
 */

import { z } from 'zod';

// Define environment variable schemas for validation
const EnvSchemas = {
  DATABASE_URL: z
    .string()
    .url()
    .refine((url) => url.startsWith('file:') || url.includes('mysql'), {
      message: 'DATABASE_URL must be a valid MySQL or SQLite connection string',
    }),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, { message: 'BETTER_AUTH_SECRET must be at least 32 characters' }),
  BETTER_AUTH_URL: z
    .string()
    .url()
    .refine((url) => url.startsWith('http://') || url.startsWith('https://'), {
      message: 'BETTER_AUTH_URL must start with http:// or https://',
    }),
  PAYSTACK_SECRET_KEY: z
    .string()
    .startsWith('sk_live_')
    .or(z.string().startsWith('sk_test_'))
    .optional(),
  PAYSTACK_WEBHOOK_SECRET: z.string().min(1).optional(),
  SMILE_ID_PARTNER_ID: z.string().min(1).optional(),
  SMILE_ID_API_KEY: z.string().min(1).optional(),
  CARTRACK_API_KEY: z.string().min(1).optional(),
  CARTRACK_ACCOUNT_ID: z.string().min(1).optional(),
  TRAMIGO_API_KEY: z.string().min(1).optional(),
  TRAMIGO_ACCOUNT_ID: z.string().min(1).optional(),
  TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  REDIS_URL: z.string().url().optional(),
};

function validateEnv(): { valid: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check required variables
  const requiredVars = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL'];

  for (const varName of requiredVars) {
    if (!process.env[varName]) {
      errors.push(`${varName} is required but not set`);
    }
  }

  // Validate format of each variable
  for (const [varName, schema] of Object.entries(EnvSchemas)) {
    const value = process.env[varName];
    if (value) {
      try {
        schema.parse(value);
      } catch (e) {
        if (e instanceof z.ZodError) {
          errors.push(`${varName}: ${e.errors[0].message}`);
        }
      }
    }
  }

  // Check for potential issues
  if (process.env.NODE_ENV === 'production') {
    if (process.env.DATABASE_URL?.startsWith('file:')) {
      warnings.push('Using SQLite in production is not recommended');
    }
    if (!process.env.REDIS_URL) {
      warnings.push(
        'Redis is not configured - caching and rate limiting will use in-memory fallback',
      );
    }
  }

  // Check for secrets that should not be committed
  const secretPatterns = [
    { pattern: /sk_live_/, var: 'PAYSTACK_SECRET_KEY', env: 'production' },
    { pattern: /pk_live_/, var: 'PAYSTACK_PUBLIC_KEY', env: 'production' },
  ];

  for (const { pattern, var: varName, env } of secretPatterns) {
    if (process.env[varName] && pattern.test(process.env[varName] || '')) {
      console.warn(`⚠️  Warning: ${varName} appears to be a live secret key in ${env} environment`);
      warnings.push(`${varName} may be a live key`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

const { valid, errors, warnings } = validateEnv();

console.log('\n=== Environment Variable Validation ===\n');

if (errors.length > 0) {
  console.error('❌ Validation failed with errors:');
  for (const error of errors) {
    console.error(`  - ${error}`);
  }
}

if (warnings.length > 0 && valid) {
  console.warn('\n⚠️  Warnings:');
  for (const warning of warnings) {
    console.warn(`  - ${warning}`);
  }
}

if (valid) {
  console.log('✅ All environment variables are valid');
}

process.exit(valid ? 0 : 1);
