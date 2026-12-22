import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'

/** The product list, and the cart badge that summarises it. */
export class InventoryPage {
  constructor(private readonly page: Page) {}

  /*
   * What more than one method uses is named once here, so a control that moves is
   * one line in this file. A selector a single method uses stays in that method.
   */
  private get products() {
    return this.page.getByTestId('inventory-item')
  }

  private get productNames() {
    return this.page.getByTestId('inventory-item-name')
  }

  private get productPrices() {
    return this.page.getByTestId('inventory-item-price')
  }

  private get sortControl() {
    return this.page.getByTestId('product-sort-container')
  }

  private get cartLink() {
    return this.page.getByTestId('shopping-cart-link')
  }

  /** Bound to layout classes rather than a `data-test` — `check:claims` lists why that is allowed. */
  private get images() {
    return this.page.locator('.inventory_item_img img')
  }

  /** The burger button, not its `data-test` image — `check:claims` lists why. One place, for two uses. */
  private get menuButton() {
    return this.page.locator('#react-burger-menu-btn')
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/inventory\.html/)
    await expect(this.page.getByTestId('title')).toHaveText('Products')
  }

  async addToCart(product: string): Promise<void> {
    await this.page.getByTestId(`add-to-cart-${product}`).click()
  }

  async removeFromCart(product: string): Promise<void> {
    await this.page.getByTestId(`remove-${product}`).click()
  }

  async openCart(): Promise<void> {
    await this.cartLink.click()
  }

  /*
   * Sorts, and does not return until the list has actually reordered.
   *
   * `selectOption` returns once the control has changed, which is before the
   * list it reorders has re-rendered — so a caller reading `prices()` straight
   * afterwards gets the *unsorted* order and concludes the sort is broken.
   * `toHaveText` polls until the DOM settles; `allTextContents` takes one
   * snapshot and cannot.
   *
   * Waiting here rather than in the test is what this style is for: the test
   * cannot reach the locator, so the page has to be the thing that knows when
   * it is ready. `locator-first` pays the same cost in the test instead.
   */
  async sortByPriceAscending(): Promise<void> {
    const before = await this.prices()
    await this.sortControl.selectOption('lohi')
    await expect(this.productPrices).toHaveText(
      [...before].sort((a, b) => Number(a.replace('$', '')) - Number(b.replace('$', ''))),
    )
  }

  /** The same wait, for the other direction: the control's price high-to-low. */
  async sortByPriceDescending(): Promise<void> {
    const before = await this.prices()
    await this.sortControl.selectOption('hilo')
    await expect(this.productPrices).toHaveText(
      [...before].sort((a, b) => Number(b.replace('$', '')) - Number(a.replace('$', ''))),
    )
  }

  /** Prices as they are shown, in the order they are shown. */
  async prices(): Promise<string[]> {
    return this.productPrices.allTextContents()
  }

  /** Image sources, for the tests that care what is actually rendered. */
  async imageSources(): Promise<(string | null)[]> {
    return this.images.evaluateAll((images) => images.map((image) => image.getAttribute('src')))
  }

  async expectProductCount(count: number): Promise<void> {
    await expect(this.products).toHaveCount(count)
    await expect(this.productNames).toHaveCount(count)
    await expect(this.productPrices).toHaveCount(count)
    await expect(this.images).toHaveCount(count)
  }

  async expectEveryPriceFormatted(): Promise<void> {
    for (const price of await this.productPrices.all()) {
      await expect(price).toHaveText(/^\$\d+\.\d{2}$/)
    }
  }

  /** A count says an element exists, not that it says or shows anything. */
  async expectEveryNameAndImagePresent(): Promise<void> {
    for (const name of await this.productNames.all()) {
      await expect(name).toHaveText(/\S/)
    }
    for (const image of await this.images.all()) {
      await expect(image).toHaveAttribute('src', /\S/)
    }
  }

  /** Every product starts at the same left edge: one column, of more than one product. */
  async expectOneColumn(): Promise<void> {
    const lefts = await this.products.evaluateAll((items) =>
      items.map((item) => Math.round(item.getBoundingClientRect().left)),
    )
    expect(lefts.length).toBeGreaterThan(1)
    expect(new Set(lefts).size).toBe(1)
  }

  /** The page is no wider than the screen, so nothing scrolls sideways. */
  async expectNothingScrollsSideways(): Promise<void> {
    const sideways = await this.page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(sideways).toBe(0)
  }

  /** The menu and the cart are on the first screen, without scrolling. */
  async expectMenuAndCartInReach(): Promise<void> {
    await expect(this.menuButton).toBeInViewport()
    await expect(this.cartLink).toBeInViewport()
  }

  /** Every add button lies inside the screen's width, so none is cut off. */
  async expectEveryAddButtonWithinWidth(): Promise<void> {
    const width = this.page.viewportSize()!.width
    const outside = await this.page.locator('[data-test^="add-to-cart"]').evaluateAll(
      (buttons, w) =>
        buttons.filter((b) => {
          const r = b.getBoundingClientRect()
          return r.left < 0 || r.right > w
        }).length,
      width,
    )
    expect(outside).toBe(0)
  }

  /** Scrolls to the last product's add button, checks it is wholly on screen, and taps it. */
  async addLastProductToCart(): Promise<void> {
    // The photos reserve no space, and the page doubles in height as they arrive.
    // Scrolled to before that, the last button is pushed off the screen again.
    await expect
      .poll(() =>
        this.images.evaluateAll((all) =>
          all.every((image) => (image as HTMLImageElement).naturalHeight > 0),
        ),
      )
      .toBe(true)
    const last = this.page.locator('[data-test^="add-to-cart"]').last()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport({ ratio: 1 })
    await last.click()
  }

  async expectCartCount(count: number): Promise<void> {
    const badge = this.page.getByTestId('shopping-cart-badge')
    if (count === 0) {
      // The element is removed entirely when the cart empties, which is right:
      // a zero badge notifies about nothing.
      await expect(badge).toHaveCount(0)
      return
    }
    await expect(badge).toHaveText(String(count))
  }

  /** Sorts A-to-Z, and waits for the list to be in that order. */
  async sortByNameAscending(): Promise<void> {
    const before = await this.names()
    await this.sortControl.selectOption('az')
    await expect(this.productNames).toHaveText([...before].sort())
  }

  /** Sorts Z-to-A, and waits for the list to be in that order. */
  async sortByNameDescending(): Promise<void> {
    const before = await this.names()
    await this.sortControl.selectOption('za')
    await expect(this.productNames).toHaveText([...before].sort().reverse())
  }

  async names(): Promise<string[]> {
    return this.productNames.allTextContents()
  }

  async openFirstProduct(): Promise<{ name: string; price: string }> {
    const name = (await this.productNames.first().textContent()) ?? ''
    const price = (await this.productPrices.first().textContent()) ?? ''
    await this.productNames.first().click()
    return { name, price }
  }

  /*
   * Waits for the list to be gone before reading the detail page.
   *
   * The URL changes before the DOM does — this is a client-side route, so for
   * a moment the URL is the detail page while the six list items are still
   * mounted. `toHaveURL` is satisfied by the URL alone and returns inside that
   * window; the name assertion then resolves to six elements and fails on
   * strict mode rather than retrying. `waitForURL` does not help, because the
   * URL was never the slow part.
   *
   * The count is what actually distinguishes the two pages, so it is what gets
   * waited on. It does not weaken the assertion below: clicking the second
   * product and asserting the first still fails, on the name.
   */
  async expectShowingProduct(product: { name: string; price: string }): Promise<void> {
    await expect(this.page).toHaveURL(/inventory-item\.html/)
    await expect(this.productNames).toHaveCount(1)
    await expect(this.productNames).toHaveText(product.name)
    await expect(this.productPrices).toHaveText(product.price)
  }

  /*
   * The button, not the `data-test` element: `open-menu` sits on the <img>
   * inside the button, and the button intercepts the click.
   *
   * On mounting, the menu (react-burger-menu) starts a timer of about 500ms that
   * puts the `hidden` attribute on the panel. A click takes `hidden` off and
   * opens the menu a moment later. If the timer fires between the two, the panel
   * says `aria-hidden="false"` and stays `hidden`: open by its own account, and
   * invisible until the page is reloaded. A test that clicks as soon as it can
   * lands there now and then, more often on a slow runner.
   *
   * So the wait is for `hidden`, which says the timer has run, and the button is
   * clicked once. Never in a retry: it toggles, so a second click closes a menu
   * that was about to open. What is checked afterwards is an entry a user can
   * see, not `aria-hidden`, which was "false" in every failure.
   */
  async openMenu(): Promise<void> {
    await expect(this.menuButton).toBeVisible()
    await expect(this.page.locator('.bm-menu-wrap')).toBeHidden()
    await this.menuButton.click()
    await expect(this.page.getByTestId('reset-sidebar-link')).toBeVisible()
  }

  async signOut(): Promise<void> {
    await this.openMenu()
    await this.page.getByTestId('logout-sidebar-link').click()
  }

  async resetAppState(): Promise<void> {
    await this.openMenu()
    await this.page.getByTestId('reset-sidebar-link').click()
  }

  /** How many buttons still read Remove — see the reset defect. */
  async staleRemoveButtonCount(): Promise<number> {
    return this.page.locator('[data-test^="remove"]').count()
  }

  async expectProductInCart(product: string): Promise<void> {
    await expect(this.page.getByTestId(`remove-${product}`)).toBeVisible()
  }

  async expectCartHolds(count: number): Promise<void> {
    await expect(this.products).toHaveCount(count)
  }
}
