# Decisions

Each decision, with the trade-off it accepted. Written when the reasoning was
fresh, including the costs — a decision recorded without its cost has not been
examined hard enough.

## 1. The question is where page knowledge lives, not whether to use page objects

"Use page objects" is where most UI advice stops, and it settles nothing. Both
packages here use them. What they disagree about is whether a selector is data
that pages compose (`locator-first`) or a private detail a page never exposes
(`page-first`).

Repeating the API repo's question — how should a suite be structured? — would
have produced a thinner version of that repo. This is the question that is
still open for UI work.

**Trade-off.** A reader expecting "POM vs no POM" will not find it, and the
distinction drawn here is finer, so the comparison has to work harder to show
that it matters at all.

## 2. Saucedemo, not a live product

A live product is the wrong subject for a suite meant to be read. It changes
without notice, it is often built to resist automation, and it is not mine to
test in public.

Saucedemo is Sauce Labs' own sample application, MIT licensed and published for
practising exactly this — and it earns the place on merit: five of its six
accounts are broken on purpose, which gives a suite genuine defects to catch.

**Trade-off.** It is a small, stable, well-behaved application. The suite
therefore says nothing about surviving a hostile page, which is a real skill
and, against a live site, often most of a suite's code. That cost is set out in
[a-site-you-do-not-own.md](a-site-you-do-not-own.md) rather than hidden.

## 3. Journeys are shared data, and parity is enforced

The API repo could pin both styles to one OpenAPI document. A browser suite has
no such artefact, so the shared thing is the journeys themselves — claims about
the product, in `packages/shared-journeys`.

`check:journeys` fails when a journey is missing from either package. Counting
tests would not catch it: two packages can have the same number of tests and
still cover different things.

**Trade-off.** Tagging every test with a journey id is ceremony, and it can
drift into being satisfied by a tag rather than by a real test. The check
verifies that a claim is made, not that it is honoured — the mutation
discipline is what covers that.

## 4. Current tooling, not the sibling repo's tooling

The API repo pins TypeScript 5 and lints with `typescript-eslint`. Copying that
here was the reflex, and it was wrong: this repo starts today, so it should
start on what is current rather than inherit a lockfile.

TypeScript 7 type-checks all three packages and Playwright runs on it without
complaint — both verified before the switch, not assumed. What TypeScript 7
breaks is `typescript-eslint`, which refuses it outright and has no released
version that accepts it.

That made the real choice explicit: keep TS 5 to keep the linter, or take TS 7
and replace the linter. This repo takes TS 7 and lints with `oxlint`, which
does not depend on the TypeScript compiler at all — so the two can never block
each other again.

`oxlint` was checked against the case that mattered rather than adopted on
reputation: an unused import, which is the error `typescript-eslint` had
already caught once in this repo's own scripts. It catches it, and found a
second real issue on the first run.

_Corrected, 22 December 2026._ This entry used to give the cost as losing
`consistent-type-imports`, for want of type-aware rules. That rule does not need
types and only had to be switched on. The rule that was missing is
`no-floating-promises`: an `expect` without its `await` passed both the linter and
`tsc`, and such an assertion may never be waited for. Both are errors now, the second through
`oxlint --type-aware` and `oxlint-tsgolint`, and taking one `await` out of a page
object was seen to fail the lint.

**Trade-off.** Type-aware linting is a second binary with its own version, built on
the same Go compiler as TS 7, so the two can hold each other up after all. The
other cost is divergence: the two repos no longer share a lint config, and a reader moving
between them meets two setups.

## 5. Mutation testing, and one mutation that lied

Every assertion in both packages was inverted and the suite watched
going red before the test was believed. That caught nothing alarming, which is
the point of doing it — the value is the assurance, not the finds.

One attempt was worth recording because it produced a _false alarm_. Disabling
an assertion with an early `if (true) return` left both cart tests passing, and
for a few minutes it looked as though the cart badge was never verified at all.
It is. A test whose assertion is skipped passes whatever the assertion was worth,
so that mutation could only ever have come out green. Changing the assertion to
something impossible — expect the badge to read `count + 99` — turned both tests
red immediately.

**The lesson is about the technique, not the code.** Removing a check does not
test the check. To learn whether an assertion runs, make it wrong; to learn
whether it would notice a defect, put the defect in the application.

_Corrected on 22 December 2026._ This section used to say that TypeScript strips
the unreachable code, so the mutation never reached the browser. Compiled and
printed, the early `return` is still there, and it runs. The fault was in the
mutation, not in the toolchain.

Decision 11 is the same discipline applied to the application, and it did find things.

**Trade-off.** Mutation testing is done by hand here, so it is only as complete
as the person doing it was patient, and nothing re-runs it when the code
changes — a mutation proven in September says nothing about the assertion after
someone edits it in November. A tool like Stryker would keep the guarantee
alive, at the cost of a dependency and a much slower run against a hosted site
that is already the bottleneck. At twenty journeys the manual pass is
affordable and the automation is not; that arithmetic reverses as the suite
grows, and this note is where to start when it does.

## 6. Structure did not protect against a shallow assertion

> **Amended by [decision 11](#11-the-application-was-mutated-and-seven-tests-asserted-less-than-they-claimed).**
> Mutating the application found one case where structure did matter: a `page-first`
> method whose name promised an exact check used a substring match, out of sight of the
> test that called it. So the null result below is about the cases tried here, and
> [comparison.md](comparison.md) has the other one.

The comparison expected to find that one style made a _wrong_ test easier to
write. It did not. Both packages would happily assert on a cart badge while the
cart behind it was empty, and both needed the same second assertion to close
that gap.

Recorded as a null result because it is the more useful finding: choosing
between these two styles is a readability and maintenance decision, not a
correctness one. What caught the shallow assertion was mutation testing, which
is orthogonal to how the suite is organised.

**Trade-off.** A null result from one comparison at one size is weak evidence,
and stating it plainly invites the reading that structure never affects
correctness. That is not the claim. Twenty journeys against a stable site is a
small sample, and the failure modes structure is supposed to prevent — a
selector duplicated in thirty places, a page's behaviour re-implemented per
test — are the kind that appear at a scale this suite never reaches. The
honest form of this finding is "not at this size", and reporting it as a null
result rather than dropping it is what keeps the comparison from only
publishing the differences it happened to find.

## 7. The numbers in the docs are checked, because they were already wrong

This repo shipped without a claims checker, unlike both of its siblings, and
repeated their mistake within a day. The journey set doubled from ten to
twenty; the README still said ten, and `comparison.md` still published line
counts measured when each package had half the tests — its central claim,
wrong by roughly 50%.

Nothing was lying. Someone wrote true numbers and the tree moved underneath
them, which is what always happens to a figure written in prose.

`check:claims` derives the published numbers that can drift from the tree — journeys from the
shared package's declaration, tests from the spec files, line counts by the
same non-comment measure the table claims to use — and fails when a document
disagrees. It earned its place twice during the change that added it: once
catching the original drift, and again when hoisting a single helper function
moved a total from 342 to 343 and the doc had to follow.

### Trade-offs

- **It parses prose with regexes**, which is fragile in the ordinary way. The
  journey-count check is anchored to a list of number words so that "the same
  browser journeys" is not mistaken for a count — a false positive it produced
  on the first run.
- **It cannot check the reasoning**, only the figures. A comparison whose
  numbers are right and whose conclusion is wrong passes cleanly.
- **The line-count check is exact**, so a refactor that changes no behaviour
  still fails CI until the table is updated. That is deliberate: a figure
  nobody has to maintain is a figure nobody can trust.

## 8. Two tests asserted less than they claimed

Found by reviewing the repo rather than by anything failing, which is the point
worth recording — both were green, and both would have stayed green through the
bug they existed to catch.

**The reset defect** asserted `toBeGreaterThan(0)` stale buttons after adding
one item. Probing the application shows the count tracks the cart: add three,
three stay stale. The assertion therefore passed whether the application left
one behind or twenty, while its own failure message claimed to describe the
defect precisely. It now adds three and asserts exactly three.

**Cancelling checkout** asserted the cart still held one item — the one item
`beforeEach` had added — and never which. A cancel that lost part of a cart, or
swapped its contents, would have passed. It now adds a second item first and names
both products.

Both were mutation-tested afterwards: replacing cancel with an explicit
emptying of the cart turns the new test red. _Corrected, 22 December 2026:_ this
entry said the old one would have passed that. It would not; rebuilt from this
description, it fails with a count of 0. The second item earns its place on a
partial loss, not on an empty cart.

**Trade-off.** Both fixes make their tests longer and more specific: three
items where one would do, two named products where a count sufficed. That is a
real cost — a test asserting exact counts breaks when the application's
behaviour legitimately changes shape, and someone will have to decide whether
a new number is a bug or a redesign. The weaker assertions never had that
problem, because they never asked a question worth getting wrong.

The larger cost is what this says about the rest of the suite. Two vacuous
assertions were found by reading, not by any check — so the honest position is
that others may exist and nothing here would catch them. The mutation
discipline in decision 5 is the answer, and it is manual, which is the same
gap named there.

## 9. A dashboard runs this suite, and the contract is its inputs

> **Partly superseded by [decision 13](#13-a-daily-run-reports-to-the-dashboard-because-the-dashboard-dispatches-nothing).**
> The dashboard dispatches nothing any more. This workflow runs on a daily schedule and
> reports its own result, so the inputs are a contract nobody calls, and the dashboard's
> test no longer holds them. The report, the signed callback and the failures it names
> are as described.

This suite is dispatched by `playwright-run-dashboard`, the same dashboard that
runs the sibling API repo. `.github/workflows/on-demand.yml` takes a request,
runs the chosen slice, merges both packages into one Allure report, uploads it,
and posts a signed result back.

**The two workflows deliberately declare the same inputs** — `style`, `scope`,
`tag`, `workers` and `run_id`. That is a contract rather than a coincidence: GitHub rejects
a dispatch carrying an input the workflow does not declare, and it rejects the
whole request rather than ignoring the extra. A caller that had to branch per
suite would be a second thing to keep in step, and it would fail loudly the
first time the two drifted.

What differs is what the inputs _mean_. The API suite's `scope` is a tag. Here
it names a spec file, because these journeys are grouped by file.

**The callback names the tests that failed.** It used to carry totals only, so a
run the dashboard knew had failed could not say which test without opening the
whole report. It now also carries up to twenty failures — title, file, tags, and
the first line of the message, cut and without terminal colour — and how many
were left out. `.github/scripts/failures.mjs` reads them from the same
`results.json` as the totals; `check:failures` holds it against fixtures. An
older dashboard ignores the field.

`tag` is optional and narrows `scope`, and here it combines with a file: Playwright
runs the tests that are in the named file and match the grep, so `auth` with
`smoke` is the three smoke tests in `auth.spec.ts`. Only `smoke` exists as a tag,
and a file with none of it (`defects`) matches nothing and fails with "No tests
found". The default is `all`, which adds nothing, so a caller that does not send
it dispatches what it always did.

**That difference is dangerous in a specific way** — though not the way this
decision first claimed. `--grep @auth` against file-grouped tests matches
nothing, and the original reasoning here was that Playwright reports "no tests
found" as a success with zero tests, so the dashboard would have recorded a
green run that asserted nothing.

Measured, that is wrong: Playwright 1.63 answers an empty selection with
`Error: No tests found` and exit 1, and `on-demand.yml` turns any non-zero exit
into `failed=true`, which the callback reports as a failed run and the job
re-raises. Nothing goes green.

The real danger is narrower and still worth designing against: the failure
carries no information. Someone who picks `auth` from the dashboard sees a
suite that appears broken, on a repository they may not have open, for a slice
that simply does not exist by that name. Diagnosing it means reading a workflow
in another repository to discover that `scope` means two different things.

The workflow therefore selects a file for every value but `all` and `smoke`;
`check:journeys` compares those options against the spec files in both
directions so a stale one is caught here rather than dispatched; and the
dashboard's own contract test holds both workflows' accepted values so a slice
this suite would refuse cannot be offered.

**Trade-off.** Two repositories now have to agree about a vocabulary neither
owns. The dashboard lists this suite's journey groups in its own source, and a
spec file renamed here goes stale there — caught by a test in the _other_ repo,
which is a strange place for this repo's contributor to find out. The
alternative was an endpoint serving the list, which is a network round trip to
learn a constant that changes only when a spec file is added or renamed.

The second cost is that this suite now has a reason to care about a deployment
it cannot see. The report steps are skipped without a `run_id`, so a
hand-started run is unaffected — but the callback and upload need three secrets
configured on this repository, and when they are missing the run still passes
while quietly reporting nothing. That is deliberate (a fork should not fail for
want of credentials it should not have) and it is exactly the shape of thing
that hides a broken deployment for a week.

---

## 10. The flake was not what it looked like, three times

`defect.reset-leaves-buttons-stale` failed on roughly one CI run in three. Six
runs, two failures, and both packages hit it — so a timing problem in the
application rather than a fault in either style.

**The first diagnosis was wrong, and it passed 42 runs.** The burger menu
slides in over ~600ms, and Playwright refuses to click an element that is still
moving; that story fits the symptom, so the fix waited for the panel to settle
and the suite went green locally forty-two times. It was still wrong. Throttling
the CPU twentyfold to imitate a loaded runner reproduced the failure _with the
fix in place_ — and measurement showed `aria-hidden` flips at 100ms while the
slide finishes at 600ms, so the guard had never been waiting for the thing it
claimed to wait for. Forty-two green runs meant the machine was too fast to
show the bug, not that the bug was gone.

**The second diagnosis was wrong too, and this section used to end with it.**
The log said `element is not visible`, repeated for the full 30-second timeout,
then a retry passing in under two seconds. That was read as a menu that never
opened, because the first click had landed before React bound its handler and
been swallowed.

So the click was repeated until `aria-hidden` said the menu was open. The proof
was a simulation, the first click deliberately eaten, and six green CI runs. The
simulation showed that the helper survives a swallowed click. It did not show
that a click had ever been swallowed.

**It came back on 13 December 2026**, in the daily run, with the loop in place.
It failed on the line _after_ the loop: `aria-hidden` was already "false", so
the click had landed and the menu had opened by its own account, and its entries
still could not be seen.

**What happens.** On mounting, the menu (react-burger-menu) starts a timer of
about 500ms that puts the `hidden` attribute on the panel. A click takes
`hidden` off and flips the state a moment later. If the timer fires between the
two, the panel is left `aria-hidden="false"` and `hidden` for good. Clicking at
a chosen moment after the button appears shows it: at 497ms the menu ended up
open and invisible in 3 tries of 4, at 300, 500 and 700ms in none of 4. A person
does not hit a window that narrow. A test that clicks as soon as it can does,
now and then, and a slow runner moves the window about.

**The fix** waits for the panel to be `hidden`, which says the timer has run,
clicks once, and then expects an entry a user can see. It opened the menu 24
times in 24 at normal speed and with the CPU slowed 6 and 20 times. The retry is
gone, and it was never safe: the button toggles, so a second click closes a menu
that was about to open.

**Trade-off.** Every test that opens the menu waits up to half a second for a
timer inside somebody else's component, and `openMenu` depends on that component
hiding its panel with an attribute. If saucedemo changes its menu, this fails,
at the line that says what it was waiting for.

**What the two wrong answers had in common** is that each came with evidence
that would have looked the same had it been wrong: a local suite too fast to
show the bug, and a simulation of the theory rather than of the failure. What
settled it was making the failure itself happen on demand.

The deeper cost is the retry that is still in `playwright.config.ts`. It masked
this for as long as it existed: the run stayed green, the numbers were right,
and only reading the log showed a test failing and passing on a second attempt.
`retries: 1` buys a suite that does not cry wolf and pays for it by making
exactly this class of bug invisible until someone goes looking.

### And another kind, in three tests at once

Three more tests were failing — `catalogue.opens-product-detail`,
`catalogue.sorts-by-price` and `defect.problem-user-images` — and this time not
intermittently. `opens-product-detail` failed **twelve times out of twelve**
when run alone, while passing when the file ran as a whole. A test that fails
in isolation and passes in company is the opposite of the usual shape, and it
is what made the cause findable.

All three were the same mistake: **reading the DOM with something that does not
retry.** `expect(locator)` polls until the page settles. `allTextContents()`,
`evaluateAll()` and `count()` take one snapshot of whatever is mounted at that
instant. Mixing them is fine until something upstream returns before the page
has caught up, and three separate things do:

- `page.click()` on a client-side route updates the URL **before** the new DOM
  replaces the old. `toHaveURL` is satisfied by the URL alone and returns
  inside that window, so the next assertion saw the old list — six elements
  where the detail page has one — and failed on strict mode rather than
  retrying. `waitForURL` does not help: the URL was never the slow part.
- `selectOption` returns once the control has changed, before the list it
  reorders has re-rendered, so the test read the unsorted order and concluded
  the sort was broken.
- `signIn` returns as soon as it has clicked submit — it cannot wait for the
  inventory page, because `locked_out_user` never reaches one — so a read
  straight afterwards returned **zero** images, mid-transition.

Every other test survives all three, because its first assertion is an `expect`
that retries. Only these three read the DOM directly, and each one read it too
early.

The fix is an `expect` in front of each direct read, waiting for the condition
that actually distinguishes the new page from the old — a count of one, a known
sort order, six images. Verified at one worker and at twelve, six runs each,
zero failures; and mutation-tested by reversing the sort and by clicking the
second product while asserting the first, both of which still fail.

A relative of it turned up on 22 December 2026. `catalogue.fits-a-phone` scrolled
to the last add button and then found it off the screen, 3 times in 40. The
product photos reserve no space, so the page goes from about 2,500 to 5,300
pixels tall as they load, and a scroll made before that no longer points at the
button. Here the early thing was an action, not a read, and `expect` could not
help: it waits, but it does not scroll again. The test now waits for the photos
first, and passed 60 times in 60 in each package.

**Trade-off.** Each of those waits is a place where a genuinely broken page now
takes five seconds to be discovered instead of failing immediately, and the
count-based ones assert something weaker than they look: `toHaveCount(1)` is
satisfied by a detail page showing the _wrong_ product. The assertion that
catches that is the one after it, which is why the wait was added in front of
the existing check rather than replacing it.

**Where the fix landed differs by style, and that is the comparison working.**
`locator-first` waits in the test, because the test holds the locator.
`page-first` waits inside the page object, because its tests cannot reach a
locator at all — `sortByPriceAscending` now does not return until the list has
reordered. Same bug, same fix, nine lines of test versus eleven lines of
source. Neither is better; it is the trade this repo exists to show, arriving
on its own.

## 11. The application was mutated, and seven tests asserted less than they claimed

Decision 5 mutated the _suite_ by hand and found nothing alarming. This time
the mutations went into the _application_: forty small defects injected into
the running saucedemo page — a badge one too high, tax at ten percent, a
product name that renders empty — and nine wrong edits to each package's own
page objects and helpers. Every one was run against both packages, so the
question is not only "does a test notice" but "do the two notice the same".

Before any fix, 41 of the 49 turned the same journeys red in both packages. The
other eight are the interesting ones.

**Four defects turned nothing red in either package:**

- A wrong-password message that said "Username not found". The test forbade two
  phrasings — "password is incorrect" and "no such user" — and this is a third.
- An item total a dollar too high, with tax and total worked out from it. The
  totals test checked the three figures against each other, so three wrong
  figures agreed.
- A summary that listed only the first line of an order. The test ordered one
  item, so "only the first" and "all of them" are the same page.
- A cart page naming every product "(Refurbished)". The cancel test compared
  names with `toContainText`, which is a substring match.

**One defect turned red in only one package.** A summary naming the backpack
"Sauce Labs Backpack (Refurbished)" failed `locator-first` and passed
`page-first`. The two were not asserting the same thing: `locator-first` used
`toHaveText`, an exact match, and `page-first` hid a substring match behind a
method called `expectOrderLists`.

**Two more were caught, but not by the test that claims the behaviour.** A
product with an empty name, and one whose image had no `src`, failed
`sorts-by-name` and `defect.problem-user-images`. `catalogue.lists-products` —
"every product shows a name, a price and an image" — counted elements and
stayed green.

**And one was a race.** Making sign-in take 400ms turned both sort tests red
in both packages: they snapshot the list with `allTextContents`, straight after
a `beforeEach` whose `signIn` returns when it has clicked submit. It is the
mistake decision 10 describes, a fourth time, in the one place the earlier
fixes did not reach.

Each is fixed in both packages, in each one's idiom, and the mutation that
exposed it now turns the same journeys red in both — except the slow sign-in,
which now turns none red because the race is gone. Run again after the fixes,
46 of the 49 fail the same journeys in both packages. The sort tests wait for the
list before they read it; `lists-products` asserts text and `src`, not counts;
wrong-password asserts the one message that names neither half; the totals test
also sums the listed prices; the summary test orders two items; names are
compared whole.

The remaining differences between the packages were not weaknesses. Three
suite-side mutations differed because of structure: `locator-first`'s defect
tests call locators directly and so never touch a broken `addToCart` helper,
while `page-first` routes everything through methods and feels it; the one
`removeFromCart` locator in `locator-first` serves a click and a later
assertion, where `page-first` spells the two separately; and `page-first` waits
for the list with a helper that also counts prices. A single extra `page-first`
sort failure in one run was the race above, seen once under load.

**One thing nearly went wrong with the technique, and is worth the same
warning decision 5 gives.** Three of the application mutations first reported
"nothing caught it" and were wrong. The defect was real — probing the live page
confirmed it — but it was applied after a 100–300ms delay, and the test had
already finished by then. A mutation has to be in force when the assertion
runs, and "survived" is only a finding after you have looked at the page.

**Trade-off.** Most of the new assertions ask a more specific question and so
fail more readily. The wrong-password test now pins the application's wording:
a different, equally vague message goes red and needs a human to decide it is
fine. Exact names break if the catalogue is renamed, and two-item tests are
longer than one-item ones. The mutations are injected into the DOM, so they
test what the page shows and say nothing about what a server does. The harness
that ran them is not in this repository, so the result is a record and not a
check: nothing re-runs it when a journey changes, which is the gap decision 5
names and this does not close.

---

**Later (12 October): the fourth ordering.** The sort tests exercised three of the four orderings the control offers;
price high-to-low was the one left out, as the README said. `catalogue.sorts-by-price` now covers both directions, in
both packages, asserted as the exact reverse of the ascending prices (equal prices are the same text, so a reversed list
of them is a descending one) and as the same products. The journey stays one journey, so the counts do not move. Six
mutations of the running page and the helpers, run against saucedemo in both packages, all red: choosing low-to-high
for the high-to-low sort (the wait for the order times out), removing the last product after sorting, and rewriting the
first price to `$0.01`. Cost: one test now holds two sorts, so a failure in the second is reported under the same
name as the first; the message says which direction.

## 12. One journey at a phone's width

Nothing exercised the responsive layout, and the README said so. Every journey ran at Desktop Chrome's 1280×720,
and saucedemo does change with the screen: two columns of products at 1280px, one from 1024px down, the sort control
folded to an icon below 800px, each add button stretched to its card on a phone. Measured at six widths before
writing anything.

`catalogue.fits-a-phone` runs the product list at 390×844 and claims what a person there can still do: the products
stack in one column (every item at the same left edge, of more than one), nothing scrolls sideways, the menu and the
cart are on the first screen, every add button lies inside the screen's width, and the farthest one, scrolled to and
tapped, puts a product in the cart. Nothing pins a pixel: the claim is about reach, not about the exact layout.

It went into the `catalogue` group rather than a group of its own. A new group is a new spec file, and that is three
edits in two repositories (the CONTRIBUTING note on new groups); a journey in an existing group is one edit here.

Twelve mutations, CSS injected into the running page in both packages, all red: two columns on a phone, a page wider
than the screen, the cart and the menu pushed off the first screen, one add button pushed past the edge, and the
farthest add button made to ignore a tap. `page-first` grew five methods on `InventoryPage` (38 lines of source),
`locator-first` 37 lines of test and no new locator; the menu button, used twice now in `page-first`, is one getter,
so the count of structure-bound locators stays at six.

**Cost.** It is a phone's width and not a phone: a desktop browser in a narrow window, without `isMobile` or
touch, so the "tap" is a mouse click and anything keyed to a touch screen is not exercised. One size, not a range: a layout that breaks only at 320px, or only in landscape, passes. The cart and
checkout are not run at a phone's width. And `toBeInViewport` says an element is on the screen, not that nothing
covers it; a tap that lands on an overlay instead is caught only for the farthest add button, which is actually
tapped.

## 13. A daily run reports to the dashboard, because the dashboard dispatches nothing

**Context.** The run dashboard became a demo (its decision 52): every visitor
gets a sandbox of their own, and every run started there is simulated. It no
longer holds a GitHub token, so it cannot start this workflow, and decision 9's
contract has no caller. Real results reached it only as the answer to a
dispatch — a callback for a run it had already created. Without dispatch
nothing new would arrive, and its history would freeze on the last run anyone
started.

**Decision.** `on-demand.yml` also runs on a daily `schedule`, half an hour
after the API suite's: the whole suite, both packages, reported as a CI run. It
makes its own id (`ci-ui-<workflow run id>-<attempt>`) and adds `suite`,
`service`, `tags` and `ref` to the callback, which is what the dashboard needs
to record a run it did not start. The `report_as_ci` input starts the same run
by hand, which is how it was first checked rather than by waiting a day.

**Reason.** The same workflow rather than a new one, because the upload, the
failure summary and the signed callback already live there, and a copy would be
a second thing to keep in step. Daily, because the dashboard is where someone
sees this suite running, and the date on its newest run is the first thing they
read. saucedemo is published to be tested, so one full run a day is the use it
exists for.

**Cost.**

- The run tests a site this repo does not own. A day saucedemo is down or slow is
  a red run that says nothing about this suite, and the dashboard shows it red
  all the same.
- A red run fails the job, and GitHub mails the owner every day it stays red.
- GitHub turns a schedule off in a public repository after 60 days without
  activity. The dashboard's history then stops quietly; the only sign is the
  date on its newest CI row.
  **1 December: a counter-measure.** After each daily run, the `keep-schedule` job enables `on-demand.yml` again
  through the REST API, from a job of its own that alone holds `actions: write`.
  Doing that is reported to restart GitHub's count; GitHub does not document
  it. So it is a hope with a date on it: the last commit was on 1 December, so
  if the daily rows are still arriving in February with no commit in between,
  it works. If they stop, the fallback is a commit, which is documented.
  _Later:_ there were commits on 8, 14 and 22 December, so February would show nothing. The count starts
  again from the last commit: 60 days after 22 December is 20 February 2027, and any commit before then
  moves it.
- **The time is a request.** GitHub starts a scheduled run when it gets to
  it, and its documentation says a run can be delayed at busy times. Measured
  over the first six days (25–30 November), this one started between
  8 h 16 min and 9 h 38 min after the time in the cron line. _Later:_ over 27 days, to 22 December,
  between one hour and 22 and a half. Nothing depends on
  the hour — the row says when it ran — but the cron line is not when the
  dashboard's newest real run will appear, and the two suites' half hour apart
  does not keep them from running at once.
- The run is always everything, so the dashboard's CI rows never show a slice,
  and `service` is always `all`.
- The five dispatch inputs are no longer a contract anything calls. They stay:
  removing them buys nothing and would break a caller written against them.

**Where.** `.github/workflows/on-demand.yml` (the `schedule` trigger, the
`report_as_ci` input, "Resolve inputs" and "Report the result"); the receiving
side is `recordCiRun` in the dashboard's `routes/webhook.ts`.

## How to add a decision

Write it when the reasoning is still fresh, and include the cost. If the
trade-off section reads as "no real downside", the decision has not been
examined hard enough yet — go back and find who it makes life worse for.
