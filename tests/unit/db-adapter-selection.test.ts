import { describe, expect, it } from 'vitest';
import { selectAdapter } from '@/lib/db/adapter';

/**
 * Prisma 7 driver-adapter selection (src/lib/db/adapter.ts). Production
 * MySQL previously did not work at all — lib/db/prisma.ts hardcoded the
 * SQLite adapter regardless of DATABASE_URL — so these cases guard the
 * branch that fixed it.
 *
 * Constructing an adapter does not open a connection (verified: the MySQL
 * cases below run fine with no MySQL server anywhere), so this stays a
 * pure unit test.
 */
describe('selectAdapter', () => {
  it('uses the SQLite adapter for a file: URL', () => {
    expect(selectAdapter('file:./dev.db').constructor.name).toBe(
      'PrismaBetterSqlite3AdapterFactory',
    );
  });

  it('uses the MariaDB adapter for a mysql:// URL', () => {
    expect(selectAdapter('mysql://user:pass@localhost:3306/cit_car_rentals').constructor.name).toBe(
      'PrismaMariaDbAdapterFactory',
    );
  });

  it('uses the MariaDB adapter for a mariadb:// URL', () => {
    expect(selectAdapter('mariadb://user:pass@localhost:3306/cit').constructor.name).toBe(
      'PrismaMariaDbAdapterFactory',
    );
  });

  it('rejects an unsupported protocol by name rather than failing inside the driver', () => {
    expect(() => selectAdapter('postgres://user:pass@localhost:5432/cit')).toThrow(
      /unsupported protocol: "postgres:"/,
    );
  });

  it('rejects an empty or malformed URL', () => {
    expect(() => selectAdapter('')).toThrow(/unsupported protocol/);
    expect(() => selectAdapter('not-a-url')).toThrow(/unsupported protocol/);
  });
});
