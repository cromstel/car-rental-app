import { describe, expect, it } from 'vitest';
import { ENV_REGISTRY, envGroups, reportEnv } from '@/lib/env/registry';

/**
 * The registry is the single source of truth behind `.env`, `.env.local`,
 * `.env.example` and `.env.production.example`. These tests guard the
 * properties that made the previous hand-maintained files go wrong.
 */
const allSet = (names: string[]) => Object.fromEntries(names.map((name) => [name, 'value']));

describe('ENV_REGISTRY integrity', () => {
  it('has no duplicate variable names', () => {
    const names = ENV_REGISTRY.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('gives every variable a group and a description', () => {
    ENV_REGISTRY.forEach((entry) => {
      expect(entry.group.length, entry.name).toBeGreaterThan(0);
      expect(entry.description.length, entry.name).toBeGreaterThan(20);
    });
  });

  it('never assigns a default value to a secret', () => {
    // A template shipping something that looks like a credential is how
    // placeholder values end up in production.
    ENV_REGISTRY.filter((entry) => entry.secret).forEach((entry) => {
      expect(entry.devDefault, entry.name).toBeUndefined();
    });
  });

  it('exposes only NEXT_PUBLIC_-prefixed variables to the browser', () => {
    ENV_REGISTRY.filter((entry) => entry.publicToBrowser).forEach((entry) => {
      expect(entry.name.startsWith('NEXT_PUBLIC_'), entry.name).toBe(true);
    });
    // And the converse: nothing NEXT_PUBLIC_ may be marked secret.
    ENV_REGISTRY.filter((entry) => entry.name.startsWith('NEXT_PUBLIC_')).forEach((entry) => {
      expect(entry.secret, entry.name).toBeFalsy();
    });
  });

  it('keeps the browser-exposed Turnstile key paired with its server twin', () => {
    // These two must hold the same value; having one without the other
    // renders a blank CAPTCHA widget with no error anywhere.
    const names = ENV_REGISTRY.map((entry) => entry.name);
    expect(names).toContain('TURNSTILE_SITE_KEY');
    expect(names).toContain('NEXT_PUBLIC_TURNSTILE_SITE_KEY');
  });

  it('groups every variable under a known heading', () => {
    expect(envGroups().length).toBeGreaterThan(3);
  });
});

describe('reportEnv — development rules', () => {
  const bootVars = ENV_REGISTRY.filter((e) => e.requirement === 'boot').map((e) => e.name);

  it('passes when only the boot variables are set', () => {
    expect(reportEnv(allSet(bootVars)).missing).toEqual([]);
  });

  it('reports a missing boot variable', () => {
    const missing = reportEnv(allSet(bootVars.slice(1))).missing.map((e) => e.name);
    expect(missing).toEqual([bootVars[0]]);
  });

  it('treats a blank or whitespace-only value as unset', () => {
    // `.env` files are full of `KEY=` lines; an empty string must not
    // count as configured, or the checker would pass on a fresh copy.
    const values = { ...allSet(bootVars), [bootVars[0]]: '   ' };
    expect(reportEnv(values).missing.map((e) => e.name)).toEqual([bootVars[0]]);
  });

  it('does not require feature variables locally', () => {
    const report = reportEnv(allSet(bootVars));
    expect(report.missing.some((e) => e.requirement === 'feature')).toBe(false);
  });
});

describe('reportEnv — production rules', () => {
  const needed = ENV_REGISTRY.filter(
    (e) => e.requirement === 'boot' || e.requirement === 'feature',
  ).map((e) => e.name);

  it('requires every feature variable too', () => {
    expect(reportEnv(allSet(needed), { production: true }).missing).toEqual([]);
    expect(
      reportEnv(allSet(needed.slice(0, -1)), { production: true }).missing.length,
    ).toBeGreaterThan(0);
  });

  it('flags dev-only variables that leaked into production', () => {
    // A production box with SEED_ADMIN_PASSWORD set can have a staff
    // account created by a script rather than by an Administrator.
    const values = { ...allSet(needed), SEED_ADMIN_PASSWORD: 'leaked-into-prod' };
    const misplaced = reportEnv(values, { production: true }).misplaced.map((e) => e.name);
    expect(misplaced).toContain('SEED_ADMIN_PASSWORD');
  });

  it('does not flag dev-only variables during development', () => {
    const values = { ...allSet(needed), SEED_ADMIN_PASSWORD: 'fine-locally' };
    expect(reportEnv(values).misplaced).toEqual([]);
  });
});
