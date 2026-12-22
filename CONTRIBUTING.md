# Contributing

How to run this, what the gates check, and how to add a journey without
breaking the comparison the repo exists to make.

The short list of rules — and why they exist — is in [CLAUDE.md](CLAUDE.md).
This file is the mechanics.

## Setup

Node 22 (see `.nvmrc`) and pnpm.

```bash
pnpm install
pnpm exec playwright install chromium
```

Chromium only. This suite runs one browser on purpose — the question it asks is
about test structure, not cross-browser rendering, and three browsers would
triple the run time to answer a question nobody asked.

There is no application to start. The suite drives
[saucedemo.com](https://www.saucedemo.com), which means **an internet
connection is a dependency** and the site being down looks exactly like a
broken suite. [docs/triage.md](docs/triage.md) covers telling those apart.

## Running tests

```bash
pnpm test              # both packages, sequentially
pnpm test:locator      # locator-first only
pnpm test:page         # page-first only
pnpm test:smoke        # the @smoke subset of both
```

To run one file or one journey:

```bash
pnpm --filter @swag-lab/locator-first exec playwright test tests/cart.spec.ts
pnpm --filter @swag-lab/locator-first exec playwright test --grep @smoke
```

Watch out for `--grep` with a journey group: **`--grep @auth` matches nothing**,
because these journeys are grouped by spec file rather than by tag. Only
`@smoke` is a tag. Name the file instead, or the journey: its id is in the test's
title, so `--grep "cart.add-updates-badge"` runs that one.

Playwright says so plainly — `Error: No tests found`, exit 1 — so locally this
costs you a second. It matters more from the dashboard, where the same exit
code arrives as a failed run and reads like a broken suite; `check:journeys`
holds the dispatchable scopes against the spec files for that reason.

### Two things that differ from the API sibling

- **Both packages can run at once.** They drive a hosted site and bind no
  ports, so nothing serialises them. The API suite has to run its two packages
  one after the other because both start a mock on the same port.
- **`retries: 1` in CI, 0 locally.** A retry converts a real intermittent
  failure into a slow one, so it hides exactly the class of bug that matters —
  [decision 10](docs/decisions.md#10-the-flake-was-not-what-it-looked-like-three-times)
  is the worked example. When investigating a flake, pass `--retries=0` or you
  will measure nothing, and `--trace=retain-on-failure` with it: the configured
  trace is recorded on the first retry, so with no retries there is none.

## Proving a test can fail

Nothing is done until you have watched the test go red for the right reason.

The trap is to switch the assertion off. **A test with its assertion removed or
skipped always passes**, however good the assertion was, so a green run after
that says nothing. Make the assertion wrong instead, or better, break what it is
about:

```ts
// Not this — with the assertion skipped, any test passes.
if (true) return
await expect(badge).toHaveText(String(count))

// This — the assertion runs and cannot pass.
await expect(badge).toHaveText(String(count + 99))
```

An impossible value shows that the assertion runs. Only a broken application
shows that it would notice: that is what
[decision 11](docs/decisions.md#11-the-application-was-mutated-and-seven-tests-asserted-less-than-they-claimed)
did, and it found seven tests that asserted less than they claimed.

Two assertions already shipped here that were green and would have stayed green
through the bug they existed to catch. Both were found by reading, not by
failing — see
[decision 8](docs/decisions.md#8-two-tests-asserted-less-than-they-claimed).

## Quality gates

The one git hook checks formatting on the staged files (below), and nothing
else. `pnpm verify` is the gate, and it is on you to run it:

```bash
pnpm verify
```

which is `format:check → lint → type-check → check:journeys → check:failures →
check:claims → test`, the same sequence CI runs in `.github/workflows/verify.yml`.

### The pre-commit hook

It runs Prettier on the staged files and nothing else. `husky init` writes
`pnpm test` there by default, which for a suite that drives a browser is
minutes, and a hook that slow gets skipped. Correctness is CI's job.

### `check:journeys`

Both packages must cover every journey in
`packages/shared-journeys/src/journeys.ts`. The comparison means nothing if one
side is quietly better tested — in the API sibling that was not hypothetical,
where one package was missing two authentication cases and looked better
protected for reasons unrelated to its style.

It checks a journey id is _claimed_ by a test that runs — a commented-out
test claims nothing, and any `test.skip`, `test.fixme` or `test.fail`, in a
title or inside a body, fails the check — not that it is honoured. The
mutation discipline above is what covers the rest.

### `check:claims`

Fails when the documents advertise a number the tree no longer supports —
journey counts, tests per package, the line counts in `docs/comparison.md`,
and how many of the application's six accounts are broken on purpose.

When it fires after you add code, update **both the table and the prose that
quotes its numbers**. The gap between the two styles is stated in a sentence as
well as a table, and only the table is checked.

The broken-account count is derived from `users.ts` and compared against every
document that states it. It is there because that one sentence was wrong in
four documents at once: they said four accounts were broken when five carry a
defect, each copy written from memory instead of from the table.

It also fails on any selector in a test file, in either package —
`page.locator(…)`, `getBy…(…)`, `$(…)`. A test may use `page` to navigate or to
check the URL, but binding to the DOM belongs in `src/`: that is the one claim
both styles make, and it held in neither until this check made it hold.

## Adding a journey

1. **Add the id and claim** to `packages/shared-journeys/src/journeys.ts`. The
   `claim` is what a report should say, in product words — not a description of
   the test. Set `smoke: true` only if it belongs in the smoke slice — the
   `smoke` scope of `on-demand.yml`, and `pnpm test:smoke` — and then put `@smoke`
   in the title of the test in both packages, or `check:journeys` fails.
2. **Write it in both packages**, each in its own idiom:
   - `locator-first` — a locator in `src/locators/`, and any clicking or
     waiting in `src/pages/index.ts`. A locator resolves and never acts.
   - `page-first` — a method on the page object, which owns both the selector
     and the steps.
3. **Tag it** with `journey('the.id')` so `check:journeys` can see it. The id
   is typed, so a typo is a compile error rather than a journey silently going
   uncovered.
4. **Prove it can fail**, then `pnpm verify`. `check:claims` will name every
   document whose count is now one short.

### If it belongs in a new journey group

A group is a spec file, and `on-demand.yml` offers those files by name. A new
one — or a renamed one — is **two edits in two repositories**:

1. `options:` in `.github/workflows/on-demand.yml`, which is what GitHub
   validates a run against. `check:journeys` holds it to the spec files, so
   skipping this one fails here.
2. `SUITE_OPTIONS.ui` in the dashboard's `packages/api/src/options.ts`, which is
   what a visitor can pick for a simulated run in the demo. Nothing checks it
   from here: skip it and the group is missing from the demo's form, while the
   daily run, which reports as `all`, still covers it.

The dashboard used to dispatch this workflow, and then the list there was a
contract — the cost recorded in
[decision 9](docs/decisions.md#9-a-dashboard-runs-this-suite-and-the-contract-is-its-inputs).
It dispatches nothing now ([decision 13](docs/decisions.md#13-a-daily-run-reports-to-the-dashboard-because-the-dashboard-dispatches-nothing)).

Assert against data the test created. There is no contract here and no way to
seed state — the application _is_ the specification — so a count the test did not
create is somebody else's number. The one exception is a fixed catalogue, where
the count is the claim: `catalogue.lists-products` expects 6.
[docs/triage.md](docs/triage.md#where-the-expected-value-comes-from) ranks the
oracles worth trusting.

## Adding a selector

`locator-first` exports it from `src/locators/`; `page-first` keeps it private
inside the page object. The application publishes `data-test`, and
`testIdAttribute` is set in both configs so `getByTestId` binds to it — without
that, every `getByTestId` silently matches nothing.

The exception worth knowing is recorded in `inventory.ts`: the burger menu is
reached by `#react-burger-menu-btn` rather than its `data-test` element,
because that attribute sits on an `<img>` inside the button and the button
intercepts the click. It is the one place the published contract points at the
wrong node.

## Commit format

No commitlint here, so this is convention rather than enforcement. Conventional
Commits, and a body that says **why** — the repo's value is its reasoning, and
a commit that only restates the diff throws that away.

## Working style

Propose an approach and say what it costs, not just what it does. Expect
pushback; several decisions in `docs/` came from arguing one down. Do not
report work as complete without running `pnpm verify` — and do not describe a
test as passing without having seen it fail first.
