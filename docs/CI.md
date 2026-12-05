# CI — GitHub Actions

The `CI` workflow (`.github/workflows/ci.yml`) is the only pipeline this repository
has. It has a single job, `lint-test-build`, which runs the same checks a
contributor is expected to run locally, in order:

| Step                     | Command                | What it catches                                   |
| ------------------------ | ---------------------- | ------------------------------------------------- |
| Lint                     | `npm run lint`         | ESLint (Airbnb + TypeScript + Next.js + jsx-a11y) |
| Format check             | `npm run format:check` | Prettier formatting drift                         |
| Type check               | `npm run type-check`   | `tsc --noEmit` type errors                        |
| Unit + integration tests | `npm run test`         | Vitest suite                                      |
| Build                    | `npm run build`        | Next.js production build failures                 |

## Triggers

```yaml
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
  merge_group:
    branches: [main]
```

- `pull_request` — every push to a branch that targets `main`.
- `push` — `main` itself, after a merge lands.
- `merge_group` — the temporary merge commit GitHub creates to test a pull
  request _as it would merge_ (including conflicts with the current `main`).
  Without this event, CI only ever runs against the PR head, so a PR can be
  green while the merge result is broken.

The job's check name is **`lint-test-build`**. That exact string is what the
branch-protection ruleset below must require.

---

## Required repo setting: make CI actually block merges

> **Until this setting is enabled, the workflow reports red but does not
> block anything.** A failing check is only advisory until GitHub is told to
> treat it as a required status check. Nothing in this repository can change
> that — it is a GitHub repository setting, not a file in the repo.

### Setup (repository owner / admin)

1. Open the repository on GitHub → **Settings**.
2. Go to **Rules → Rulesets** (or **Branches → Branch protection rules** on
   older repositories — the two are the same feature under different names).
3. Choose **New ruleset → New branch ruleset**.
4. Set **Enforcement status** to **Active**.
5. **Target branches**: select **Include** → add the pattern `main`.
   (Use `refs/heads/main` if the ruleset is scoped by name.)
6. Under **Rules**, add **Require status checks to pass**:
   - **Status checks required** → add **`lint-test-build`**.
     GitHub will list it by name once the workflow has run at least once on
     `main` — if it does not appear in the picker, run the workflow once
     (push an empty commit to `main`) and come back.
   - Also add **`lint-test-build (merge_group)`** — the check name GitHub
     gives the same job when it runs on the `merge_group` event. This is what
     makes the _merge result_ be gated, not just the PR head. It only becomes
     selectable after a `merge_group` run has produced a check run once.
   - **Do not** require the whole workflow by name (`CI`) if the picker
     offers it — that waits for the whole workflow instead of the specific
     job, and would also require any future job in this workflow.
7. Under **Rules**, add **Require branches to be up to date before merging**
   (this is the "Require branches up to date" toggle; the ruleset equivalent
   is **Require branches to be up to date**). This forces the merge queue to
   re-test against the latest `main` instead of merging a stale head.
8. Under **Rules**, add **Require conversation resolution before merging**
   (this is the "require conversation resolution" setting; the ruleset
   equivalent is **Require conversation resolution before merging**). Review
   threads must be resolved before the merge can proceed.
9. Optionally, under **Settings**, enable **Require signed commits** and
   **Require linear history** — this is a policy choice, not needed for CI
   to block.
10. Click **Create**.

### Verifying it works

1. Open any pull request against `main`.
2. Confirm the **Checks** tab shows `lint-test-build` (and, once the merge
   queue is enabled, `lint-test-build (merge_group)`).
3. Confirm the PR shows a red **"Merge blocked"** / "Some checks were not
   successful" banner while a check is failing.
4. Confirm the **Conversation** / review threads must be resolved before the
   **Merge** button enables.

### If the status check never appears in the picker

GitHub only offers status checks that have reported at least once against
the target branch. Open the **Actions** tab, run the `CI` workflow manually
on `main` (**Run workflow**), wait for it to finish, and reopen the ruleset
picker.

### Why the workflow alone is not enough

The workflow file defines _what is checked_; the ruleset defines _what is
allowed to merge_. A green/red workflow that nothing references changes no
merge decision. Both halves are required:

- `merge_group` trigger in `.github/workflows/ci.yml` → the merge result is
  actually tested.
- `lint-test-build` required status check in the ruleset → a failing test
  actually blocks the merge.

---

## Local equivalent

```bash
npm ci
npm run db:generate
npm run lint
npm run format:check
npm run type-check
npm run test
npm run build
```

`npm run db:generate` is only needed once after `npm ci` (it regenerates the
Prisma client and syncs `prisma/schema.mysql.prisma` from
`prisma/schema.prisma`).

## Related

- [TODO-CHECKLIST.md §15](../TODO-CHECKLIST.md) — the non-functional
  requirements this pipeline and the accessibility/vitals work satisfy.
