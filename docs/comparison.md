# Two styles, one journey set

Both packages cover the same journeys, run under the same configuration, and
are held to that by `check:journeys`. What differs is where the knowledge of
the page lives.

This document is the scorecard. It will try to be useful rather than
flattering: where one style wins, it will say so.

## What each style costs, measured

Both packages cover the same twenty-one journeys and pass. The numbers below are
non-comment, non-blank lines.

|           | `locator-first` | `page-first` |
| --------- | --------------- | ------------ |
| source    | 80              | 282          |
| tests     | 351             | 276          |
| **total** | **431**         | **558**      |

`locator-first` is smaller overall by 127 lines, and the split is the
interesting part: its source is under a third of the size, while its tests are
longer. That is the trade made visible — the knowledge has to live somewhere,
and this style puts more of it in the test.

The gap in lines widened as the suite grew, and mostly because the suite did. As a
ratio, `page-first` was 1.18 times the size at ten journeys, about 1.24 at twenty
and 1.25 at twenty-one. It is 1.29 now, and that last step is not a journey: on
22 December its page objects began naming each shared control once instead of
repeating the selector, which took 18 lines (below). The twenty-first journey, the
list at a phone's width, shows where the lines go: five methods on `InventoryPage` (45 lines of
source) against 46 lines in `locator-first`'s test, which reuses the locators it
already had. `page-first` pays a fixed cost per behaviour — a method on a page
object — where `locator-first` pays it once per selector and then reuses it
from the test. Four points on one small suite suggest a slightly growing share, and
do not establish a rule for a larger one; the figures are checked in CI because
they move.

One movement is a worked example of the same trade. Three tests
were reading the DOM before it had settled, and fixing them cost
`locator-first` nine lines **in its tests** and `page-first` eleven **in its
source** — the wait went into the page object, because its tests cannot reach
a locator to wait on. Neither number is better; they are the same fix landing
where each style keeps its knowledge.

## Where each one wins

**`page-first` reads better at the call site.** Most of its auth tests are two
lines:

```ts
await login.signIn(users.lockedOut)
await login.expectRefused(/locked out/)
```

The `locator-first` equivalent spells out the URL check and the error locator
in the test. Someone skimming to learn what the suite covers gets there faster
in `page-first`.

**`locator-first` absorbs a new assertion without ceremony.** The journey at a
phone's width asked things nobody had asked of the list before: is it one column,
is every add button inside the screen. In `locator-first` those are lines in the
test, on locators that already existed. In `page-first` they are five new methods,
because a test cannot reach the elements at all.

That is the style's design working as intended, and it is also its cost: every
unanticipated assertion is a round trip through the page object. It is not every
assertion: a message the page object already checks takes a new argument to
`expectRefused` and no new method. (`expectRefusalRevealsNothing`, which this
document used to offer as its example, is one of those. It has a name because the
name says why, not because it had to.)

**A selector change is one line in either, if the page object is written with care.**
This document used to give this one to `locator-first`, on the ground that
`page-first` spread its selectors across its methods. It did: one of them was
written out ten times. That was how these page objects had been written and not what
the style requires. Each control that more than one method uses is a private getter
now. What is left is where the pressure comes from: in `locator-first` there is no
other place to put a selector, and in `page-first` it takes somebody noticing the
second use.

**There is a middle, and it is what Playwright's own guide shows.** Its
[page object example](https://playwright.dev/docs/pom) has locators as `readonly`
fields of the class next to the methods, and the test may use both. Neither package
does that, on purpose: the two here are the ends of the range, because the ends are
easier to compare. A team starting today would probably begin in the middle.

## Where the difference did not show up

Neither style made a _wrong_ test easier to write, which was the difference
this document expected to find. Both would happily assert on a badge while the
cart behind it was empty; both needed the same second assertion to close that.

That is worth recording as a null result: the structure of a suite does not
protect against a shallow assertion. Only mutation testing did — see the note
in `docs/decisions.md`. A second, larger pass (below) found the one place the
structure did change what a test asserted, and not in the direction the style
claims for itself.

## Do the two assert equally strongly?

`check:journeys` proves both packages cover the same journeys. It cannot prove
they check them as hard, so that was measured instead: 49 defects, forty
injected into the running application and nine made to each package's own page
objects and helpers, each run against both. The method and what it found are in
[decision 11](decisions.md#11-the-application-was-mutated-and-seven-tests-asserted-less-than-they-claimed).

|                                      | before fixes | after fixes |
| ------------------------------------ | ------------ | ----------- |
| same journeys red in both packages   | 41           | 46          |
| red in neither                       | 4            | 1           |
| red in one package and not the other | 4            | 2           |

The four that turned nothing red were real gaps, and they were in both
packages: a wrong-password message that named the field in words the test did
not forbid, an item total shifted along with its tax and total, a summary that
listed only the first line of an order, and product names compared as
substrings. The one that remains "red in neither" is the slow sign-in, which
stopped failing because the race it exposed is fixed.

**The structure did matter once, and it hid the weakness.** `page-first` checked
the order summary with `expectOrderLists`, whose body used a substring match. A
product named "Sauce Labs Backpack (Refurbished)" passed there and failed in
`locator-first`, which spelled the same check out in the test with an exact
`toHaveText`. A reader of the `page-first` test sees a method whose name says
"exactly what was ordered" and has no reason to open it. That is the cost of the
style this document already names — assertions live out of sight — shown on a
real defect rather than as an argument.

The two that still differ are structure and not strength. `locator-first`'s
defect tests call locators directly, so a broken `addToCart` helper never
reaches them; `page-first` routes them through methods and they go red. And
`page-first` waits for the product list with a helper that counts prices, so a
broken price locator reaches one more test there.

## The honest limit

Twenty-one journeys against a small, well-behaved application. The differences above
are real but they are measured at a scale where both styles work. A suite of
two hundred tests against a hostile page might separate them differently, and
this repo cannot say.
