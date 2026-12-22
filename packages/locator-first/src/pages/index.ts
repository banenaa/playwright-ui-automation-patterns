import { expect, type Page } from '@playwright/test'
import { PASSWORD, type User } from '@swag-lab/shared-journeys'
import { loginLocators } from '../locators/login.js'
import { inventoryLocators } from '../locators/inventory.js'
import { checkoutLocators } from '../locators/checkout.js'

/**
 * Behaviour, composed from locators it does not own.
 *
 * These are thin on purpose. A page here knows the *order* of things — fill,
 * then submit — and nothing about where any control is. That is the trade the
 * style makes: a selector change never reaches this file, but a test can still
 * reach a locator directly when it needs to, because the locators are exported.
 */

export async function signIn(page: Page, user: User): Promise<void> {
  await page.goto('/')
  await loginLocators.username(page).fill(user.name)
  await loginLocators.password(page).fill(PASSWORD)
  await loginLocators.submit(page).click()
}

export async function addToCart(page: Page, product: string): Promise<void> {
  await inventoryLocators.addToCart(page, product).click()
}

export async function removeFromCart(page: Page, product: string): Promise<void> {
  await inventoryLocators.removeFromCart(page, product).click()
}

export async function openCart(page: Page): Promise<void> {
  await inventoryLocators.cartLink(page).click()
}

/**
 * Opens the burger menu, and does not return until it is actually open.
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
 *
 * It lives here rather than in `inventoryLocators` because a locator in this
 * package is a locator — resolving one must not click anything. This is
 * behaviour composed from locators, which is what this file is for.
 */
export async function openMenu(page: Page): Promise<void> {
  await expect(inventoryLocators.menu(page)).toBeVisible()
  await expect(inventoryLocators.menuPanel(page)).toBeHidden()
  await inventoryLocators.menu(page).click()
  await expect(inventoryLocators.resetState(page)).toBeVisible()
}

/** Fills the address step. `postalCode` is optional so a test can omit it. */
export async function fillAddress(
  page: Page,
  details: { firstName: string; lastName: string; postalCode?: string },
): Promise<void> {
  await checkoutLocators.firstName(page).fill(details.firstName)
  await checkoutLocators.lastName(page).fill(details.lastName)
  if (details.postalCode !== undefined) {
    await checkoutLocators.postalCode(page).fill(details.postalCode)
  }
  await checkoutLocators.continue(page).click()
}
