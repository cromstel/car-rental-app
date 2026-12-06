# CIT Car Rentals — Authentication Pages Design Plan

## Subject & Context

Car rental & fleet management platform in Ghana. Auth is the "check-in" before a journey — verification, trust, motion. The logo is a wheel in motion (C-ring + diagonal line). Current pages are generic centered cards; they should feel like the start of a journey.

---

## Color Palette (refined from brand tokens)

| Token            | Hex       | Role                                                        |
| ---------------- | --------- | ----------------------------------------------------------- |
| `--color-cloud`  | `#F7F7F5` | Base background — warm paper, not sterile white             |
| `--color-ink`    | `#12233F` | Primary text, deep navy — authority, night driving          |
| `--color-gold`   | `#E8A33D` | Primary action, highlights — Ghanaian warmth, sun on chrome |
| `--color-route`  | `#1FA97E` | Success, verified states — green light, go                  |
| `--color-alert`  | `#D97706` | Warning, pending — amber signal                             |
| `--color-signal` | `#DC2626` | Error, destructive — brake light                            |
| `--color-slate`  | `#64748B` | Muted text, placeholders — dashboard gauges                 |

Dark mode inversions keep semantic meaning (gold stays gold, route stays green).

---

## Typography

| Role                | Face                     | Weights       | Scale                                      |
| ------------------- | ------------------------ | ------------- | ------------------------------------------ |
| Display / Headlines | **Space Grotesk**        | 300, 500, 700 | Clamp: 2.5rem → 3.5rem (mobile → desktop)  |
| Body / UI           | **Inter**                | 400, 500, 600 | 1rem base, 1.5 line-height                 |
| Mono / Codes        | **JetBrains Mono** (new) | 400, 500      | OTP codes, backup codes, reference numbers |

Space Grotesk carries the geometric "C-ring" personality. Inter disappears into readability. JetBrains Mono for anything machine-readable.

---

## Layout Concept: "The Check-In Counter"

### Desktop (≥1024px) — Asymmetric Split

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  ████████  BRAND SPACE (45%)           FORM SPACE (55%)    │
│  █ LOGO    █                              ┌─────────────┐  │
│  █         █   "Start your journey"       │  ████████   │  │
│  █         █   Substance, not marketing    │  █ FORM   █  │
│  █         █                               │  █ FIELDS █  │
│  █         █   • Verified drivers          │  ████████   │  │
│  █         █   • GPS-tracked fleet         │  [ ACTION  ]  │
│  █         █   • 24/7 support              │               │
│  █         █                               │  "Need help?" │
│  █         █                               └─────────────┘  │
│  ████████  █  diagonal motion line  █                       │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

- **Left panel**: Brand messaging, not hero fluff. Three trust signals (verified, tracked, support).
- **Right panel**: Form as a structured document — "boarding pass" metaphor. White card on warm base.
- **Diagonal motion line**: Subtle SVG from logo's diagonal, running top-left to bottom-right across the split. 1px, gold, 20% opacity. The only decoration.

### Mobile (<1024px) — Stacked

```
┌─────────────────┐
│   LOGO          │
│   Headline      │
│   3 trust chips │  (inline, pill-shaped, gold border)
├─────────────────┤
│  ████████████   │  ← Form card, full width
│  █ FORM FIELDS █  │
│  ████████████   │
│  [ PRIMARY ]    │
│  Secondary link │
└─────────────────┘
```

### Alignment

- **Left-aligned** throughout. Centered is passive; left-aligned is purposeful (like a document, a license, a boarding pass).
- Form labels above inputs, not floating. Clear hierarchy.
- 80ch max line length on brand copy.

---

## Component Patterns

### Form Card

- White (`--card`) on `--color-cloud` base
- Border: 1px `--border` (`#E2E4E9`)
- Radius: `--radius-lg` (0.625rem) — not pill, not sharp
- Padding: 2rem (mobile), 2.5rem (desktop)
- Subtle shadow: `0 4px 24px -8px rgb(18 35 63 / 0.08)` — depth without drama

### Input Fields

- Height: 48px (touch target)
- Border: `--input` (`#E2E4E9`), focus: `--ring` (gold) 2px
- Background: transparent (inherits card white)
- Placeholder: `--muted-foreground` (slate)
- Error: `--destructive` border + ring, inline message below

### Buttons

| Variant   | Style                                             | Use                                           |
| --------- | ------------------------------------------------- | --------------------------------------------- |
| Primary   | `--primary` (ink) bg, white text, gold focus ring | Main actions: Sign in, Create account, Verify |
| Secondary | `--secondary` (slate-100) bg, ink text            | "Resend code", "Back"                         |
| Ghost     | Transparent, gold text, gold underline on hover   | "Forgot password?", "Switch to password"      |

**No gradient washes. No shadow on buttons. Gold focus ring is the only brand moment.**

### Trust Chips (Mobile)

- Pill radius (`--radius-xl`)
- Gold border (`--color-gold` / 30%), ink text
- Icon + text: Shield (verified), Satellite (GPS), Headset (support)
- 3 across on mobile, stacked on desktop left panel

### OTP Input

- 6 separate mono inputs (JetBrains Mono, 1.5rem, letter-spacing 0.25em)
- Auto-advance, paste splits into 6
- Focus: gold ring on active cell only
- "Resend" as ghost button below, countdown timer (60s → 0)

### MFA Setup

- Step 1: Password confirmation (single field)
- Step 2: TOTP URI as **copyable mono block** (not QR yet — per existing code)
- Backup codes: mono, 2 columns, copy-all button
- Verification: 6-digit mono input

---

## Motion & Interaction

### Page Load (one orchestrated moment)

1. Brand panel: fade in (200ms) + slide from left (32px, 300ms, ease-out)
2. Form panel: fade in (200ms, delay 100ms) + slide from right (32px, 300ms, ease-out)
3. Diagonal line: draw from top-left to bottom-right (600ms, ease-in-out, delay 200ms)
4. **Total: ~800ms. One sequence. No stagger per field.**

### Interactions

- Input focus: border color transition (150ms), ring fade-in (100ms)
- Button press: scale(0.98) (50ms), background transition (150ms)
- Tab switch (Individual/Corporate): cross-fade (150ms), no slide
- Error shake: translateX ±8px × 3 (300ms) — only on submit failure
- Success: checkmark draw in button (400ms) → redirect

### Respects `prefers-reduced-motion`

All animations disable to 0.01ms per existing globals.css.

---

## Copy Principles

- **Active, specific**: "Sign in to your account" not "Welcome back"
- **Trust signals as facts**: "12,000+ verified drivers" not "Trusted by thousands"
- **Error states**: "That email isn't registered" not "Invalid credentials"
- **Empty states**: "No bookings yet — start your first trip" not "No data"
- **Button labels = outcomes**: "Create account" not "Submit", "Send code" not "Continue"

---

## Pages to Refactor

| Page                     | Current                                         | New Concept                                                                    |
| ------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------ |
| `/auth/login` (customer) | Tabs (password/OTP) centered card               | Split: brand left, form right. Tabs become segmented control in form header.   |
| `/auth/register`         | Tabs (individual/corporate) centered, long form | Split: brand left, form right. Corporate fields progressive disclosure.        |
| `/auth/forgot-password`  | Centered card, two states                       | Split: brand left, form right. Success state = checkmark + "Check your inbox". |
| `/admin/auth/login`      | Centered card, staff-only note                  | Minimal: logo, headline, form. No brand panel — staff know the brand.          |
| `/admin/auth/mfa-setup`  | Centered card, two steps                        | Full-width form card, step indicator (1 of 2, 2 of 2). TOTP as copyable block. |

---

## Implementation Notes

### New Components Needed

1. `AuthLayout` — asymmetric split wrapper (desktop) / stacked (mobile)
2. `TrustChips` — three trust signals component
3. `OtpInput` — 6-cell mono input with auto-advance
4. `FormCard` — styled card wrapper with consistent padding/shadow
5. `StepIndicator` — for MFA setup (1 of 2, 2 of 2)

### CSS Variables to Add (in globals.css)

```css
:root {
  --auth-diagonal-opacity: 0.15;
  --auth-form-shadow: 0 4px 24px -8px rgb(18 35 63 / 0.08);
  --font-mono: var(--font-jetbrains-mono), ui-monospace, monospace;
}
```

### Font Addition

Add JetBrains Mono via `next/font/local` in layout.tsx (vendored like Space Grotesk/Inter).

### Responsive Breakpoints

- Mobile: < 768px (stacked)
- Tablet: 768px–1023px (stacked, form max-width 480px)
- Desktop: ≥1024px (asymmetric split)

---

## Self-Critique Checklist

- [ ] No warm cream default (#F4F1EA) — using `--color-cloud` `#F7F7F5` (brand token)
- [ ] No single-word accent in headlines
- [ ] No ALL-CAPS labels
- [ ] No numbered markers (01/02/03) — content isn't a sequence
- [ ] No SaaS card kit (identical rounded cards, same shadow everywhere)
- [ ] No template chrome (eyebrow labels, middle-dot meta, spaced em-dash labels, → arrows)
- [ ] One memorable element: asymmetric split + diagonal motion line
- [ ] Restraint: everything else quiet, disciplined
- [ ] Accessible: focus states, contrast, reduced motion
- [ ] Responsive: works down to 375px
- [ ] Ghanaian context: warmth (gold, cloud), trust (ink, route), motion (diagonal)
