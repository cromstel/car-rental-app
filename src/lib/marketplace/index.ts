import { StubMarketplaceAdapter } from './stub-adapter';
import type { MarketplaceAdapter } from './contract';

/**
 * The adapter registry — the single place that decides WHICH partner the
 * app talks to. TODO-CHECKLIST.md §11 (PRD §6.12).
 *
 * The contract itself (the types and the `MarketplaceAdapter` interface)
 * lives in `./contract`, which has no dependencies of its own. That split
 * is what keeps the import graph acyclic: the stub implements the
 * contract, and the registry — which imports the stub — depends on the
 * contract too, so the stub and the registry never import each other.
 *
 * With no partner configured this resolves to the stub, which logs every
 * call — so the publish path is real code that runs in every environment,
 * not a branch that never executes.
 */

export type {
  InboundBookingRequest,
  ListingSyncStatus,
  MarketplaceAdapter,
  MarketplaceListingPayload,
  MarketplacePlatform,
  PublishResult,
} from './contract';
export { logOutbound } from './contract';

let adapterOverride: MarketplaceAdapter | undefined;

/**
 * The adapter the app talks to. With no partner configured this is the
 * stub, which logs every call — so the publish path is real code that runs
 * in every environment, not a branch that never executes.
 */
export const getMarketplaceAdapter = (): MarketplaceAdapter => {
  if (adapterOverride) return adapterOverride;
  return new StubMarketplaceAdapter();
};

/** Test hook: install a fake adapter. Never used in production code paths. */
export const setMarketplaceAdapterForTests = (adapter: MarketplaceAdapter | undefined): void => {
  adapterOverride = adapter;
};
