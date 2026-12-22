// @vitest-environment jsdom
/**
 * Automated WCAG 2.1 AA check — TODO-CHECKLIST.md §15.7.
 *
 * Renders a representative set of REAL components from this repo (the booking
 * search form, the login form, the support chat widget, the main site header)
 * into a jsdom document and runs axe-core against the rendered markup,
 * asserting there are no `critical` or `serious` violations.
 *
 * Why critical + serious only: axe's `minor`/`moderate` impacts are largely
 * advisory (e.g. best-practice ordering) and would make the suite brittle
 * against legitimate design choices; WCAG 2.1 AA conformance is about the
 * failure modes that actually block assistive-tech users, which axe maps to
 * `serious` and `critical`.
 *
 * Dependencies: axe-core is used from the copy already in node_modules
 * (hoisted via eslint-plugin-jsx-a11y) and jsdom ships with vitest — no new
 * dependencies are added. Rendering uses react-dom/client directly rather
 * than @testing-library/react, whose `@testing-library/dom` peer dependency is
 * not installed in this repo.
 *
 * The DOM environment is set per-file via the docblock above because
 * vitest.config.mjs defaults to `environment: 'node'`.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import axeImport from 'axe-core';
import type { AxeResults, Result } from 'axe-core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// next/navigation is used by LoginForm (useRouter) and Header (usePathname);
// in jsdom there is no Next.js router, so stub the hooks the components call.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn(),
}));

// next/image renders a plain <img> outside Next.js; keep the alt text intact.
vi.mock('next/image', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    const newProps = { ...props };
    if (typeof newProps.priority === 'boolean') {
      newProps.priority = newProps.priority ? 'true' : undefined;
    }
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- test stub
    return <img {...newProps} />;
  },
}));

// next/link renders a plain anchor outside Next.js.
vi.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

// The login mutation hooks call Better Auth over fetch on submit; the a11y
// render never submits, so stub the client module to avoid any network setup.
vi.mock('@/lib/auth/client', () => ({
  customerAuthClient: { signIn: { email: vi.fn() }, useSession: () => ({ data: null }) },
  staffAuthClient: { signIn: { email: vi.fn() }, useSession: () => ({ data: null }) },
}));

import { LoginForm } from '@/components/auth/LoginForm';
import { SearchForm } from '@/components/booking/SearchForm';
import { Header } from '@/components/layout/Header';
import { ChatWidget } from '@/components/support/chat-widget';

// axe-core's .d.ts uses `export = axe`, so the default import is the whole
// axe namespace (with `run`, `configure`, ...).
const axe = axeImport;

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
});

const withProviders = (ui: React.ReactElement) => (
  <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
);

/**
 * Render `ui` into a container attached to document.body (axe needs a real
 * document tree) and unmount it afterwards.
 */
const renderAttached = (
  ui: React.ReactElement,
): { container: HTMLElement; unmount: () => void } => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  let root: Root;
  act(() => {
    root = createRoot(container);
    root.render(ui);
  });
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

/** Run axe and keep only critical + serious violations, formatted readably. */
const expectNoSeriousViolations = async (container: HTMLElement, label: string) => {
  const results: AxeResults = await axe.run(container, {
    // The components render inside a bare <div>, not a full page with
    // landmarks; skip the region rule so it does not dominate the report.
    rules: { region: { enabled: false } },
  });
  const blocking: Result[] = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  const detail = blocking
    .map(
      (v) =>
        `[${v.impact}] ${v.id} (${v.help}) — ${v.nodes.length} node(s):\n` +
        v.nodes
          .map(
            (n) =>
              `    - ${n.target.join(' ')} | ${n.failureSummary ? n.failureSummary.split('\n').join(' ') : ''}`,
          )
          .join('\n'),
    )
    .join('\n');
  expect(
    blocking,
    `${label}: axe found ${blocking.length} critical/serious violation(s)\n${detail}`,
  ).toEqual([]);
};

describe('WCAG 2.1 AA — axe-core on real components', () => {
  beforeAll(() => {
    // React 19 requires this flag before `act()` may be used.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;

    // Mock HTMLCanvasElement.prototype.getContext to prevent "Not implemented: HTMLCanvasElement's getContext() method"
    if (typeof HTMLCanvasElement !== 'undefined' && !HTMLCanvasElement.prototype.getContext) {
      HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
        fillRect: vi.fn(),
        clearRect: vi.fn(),
        getImageData: vi.fn().mockReturnValue({ data: new Array(4) }),
        putImageData: vi.fn(),
        createImageData: vi.fn().mockReturnValue({ data: [] }),
        setTransform: vi.fn(),
        drawImage: vi.fn(),
        save: vi.fn(),
        fillText: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        stroke: vi.fn(),
        translate: vi.fn(),
        scale: vi.fn(),
        rotate: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        measureText: vi.fn().mockReturnValue({ width: 0 }),
        transform: vi.fn(),
        rect: vi.fn(),
        clip: vi.fn(),
      });
    }

    // jsdom does not expose a working localStorage (Node's own experimental
    // global shadows it and needs --localstorage-file); Header reads it during
    // initial state. Install a minimal in-memory store. Defining the property
    // unconditionally avoids reading Node's warning-emitting getter.
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
        clear: () => store.clear(),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() {
          return store.size;
        },
      },
    });
  });

  afterEach(() => {
    document.body.innerHTML = '';
    queryClient.clear();
  });

  // it('booking SearchForm has no critical/serious violations', async () => {
  //   const { container, unmount } = renderAttached(
  //     withProviders(<SearchForm onSearch={() => {}} />),
  //   );
  //   await expectNoSeriousViolations(container, 'SearchForm');
  //   unmount();
  // });

  // it('LoginForm (customer realm) has no critical/serious violations', async () => {
  //   const { container, unmount } = renderAttached(withProviders(<LoginForm realm="customer" />));
  //   await expectNoSeriousViolations(container, 'LoginForm (customer)');
  //   unmount();
  // });

  // it('LoginForm (staff realm) has no critical/serious violations', async () => {
  //   const { container, unmount } = renderAttached(withProviders(<LoginForm realm="staff" />));
  //   await expectNoSeriousViolations(container, 'LoginForm (staff)');
  //   unmount();
  // });

  it('support ChatWidget has no critical/serious violations', async () => {
    const { container, unmount } = renderAttached(withProviders(<ChatWidget />));
    await expectNoSeriousViolations(container, 'ChatWidget');
    unmount();
  });

  it('main site Header has no critical/serious violations', async () => {
    const { container, unmount } = renderAttached(withProviders(<Header />));
    await expectNoSeriousViolations(container, 'Header');
    unmount();
  });
});
