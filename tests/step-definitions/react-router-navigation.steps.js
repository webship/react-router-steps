'use strict';

// Client-side navigation: following a link or going back without a full page
// reload, the link of the current page, a link whose page is still loading,
// the page waiting for the server (with the server's answers held back), the
// loading state of a part of the page, and how the address bar changed
// (a new history entry, or the last one replaced).

const { Given, Then, When } = require('@cucumber/cucumber');
const {
  budget,
  failure,
  listed,
  pathOf,
  shortUrl,
  documentId,
  addressCommits,
  pageReady,
  pendingWork,
  afterAction,
  personClick,
  linkByName,
  visibleNames,
  holdAnswers,
  releaseAnswers,
  frames,
  eventually,
} = require('./react-router-helpers');

const RELOAD_HINT = 'A link of the app moves to its page on the client: the router loads only the page\'s data and keeps the document. A full page load means the link is a plain <a> (not one of the router\'s links), it points outside the app, or the app has not hydrated yet.';

/** A link by its name, or a failure that lists the links of the page. */
async function link(world, name) {
  const locator = await linkByName(world, name);
  if (!(await locator.count())) {
    throw failure(world, `Expected a link "${name}", but the page has none (${world.page.url()}). Its links: ${listed(await visibleNames(world, 'link'))}.`, 'A link is found by the words a person reads on it, or its accessible name.');
  }
  return locator;
}

/**
 * Follow a link the way a person does, and check that the app moved to its
 * page on the client: the document stays the same, only the page's data is
 * loaded. Waits until the new page is ready.
 *
 * Example #1: When I click the link "About" without a full page reload
 * Example #2: When I follow the link "Ivy Example" without a full page reload
 * Example #3: And I click the link "Ivy Example" without a full page reload
 * Example #4: When we click the link "About" without a full page reload
 * Example #5: And we follow the link "Oak Example" without a full page reload
 */
When(/^(I |we )*(?:click|follow) the link "([^"]+)" without a full page reload$/, { timeout: 60000 }, async function (pronounCase, name) {
  await pageReady(this);
  const before = await documentId(this);
  const locator = await link(this, name);
  const href = await locator.getAttribute('href');
  await afterAction(this, () => personClick(this, locator, `the link "${name}"`));
  const after = await documentId(this);
  if (!before || before !== after) {
    throw failure(this, `Expected the link "${name}" (${href}) to open its page without a full page reload, but the browser loaded a new document (${this.page.url()}).`, RELOAD_HINT);
  }
});

/**
 * Go back one page in the history, and check that the app showed the earlier
 * page on the client, with no new document.
 *
 * Example #1: When I go back without a full page reload
 * Example #2: And I go back without a full page reload
 * Example #3: When we go back without a full page reload
 * Example #4: Then I go back without a full page reload
 * Example #5: And we go back without a full page reload
 */
When(/^(I |we )*go back without a full page reload$/, { timeout: 60000 }, async function (pronounCase) {
  await pageReady(this);
  const before = await documentId(this);
  const from = this.page.url();
  await afterAction(this, () => this.page.evaluate(() => history.back()));
  await eventually(this, async () => this.page.url(), (url) => url !== from);
  await pageReady(this);
  const after = await documentId(this);
  if (this.page.url() === from) {
    throw failure(this, `Expected to go back from ${shortUrl(from)}, but the page stayed there.`, 'There is no earlier page in this tab\'s history: open one first.');
  }
  if (!before || before !== after) {
    throw failure(this, `Expected to go back without a full page reload, but the browser loaded a new document (${this.page.url()}).`, RELOAD_HINT);
  }
});

/**
 * The link to the page the browser shows is marked as the current page
 * (aria-current="page", which the router's navigation links set). With "not",
 * it is not.
 *
 * Example #1: Then the link "Ivy Example" should be marked as the current page
 * Example #2: Then the link "Oak Example" should not be marked as the current page
 * Example #3: And the link "Ivy Example" should be marked as the current page
 * Example #4: But the link "Ivy Example" should not be marked as the current page
 * Example #5: And the link "Elm Example" should be marked as the current page
 */
Then(/^the link "([^"]+)" should( not)* be marked as the current page$/, async function (name, not) {
  await pageReady(this);
  const locator = await link(this, name);
  const current = await locator.getAttribute('aria-current');
  if (!not && current !== 'page') {
    const marked = await this.page.evaluate(() => [...document.querySelectorAll('a[aria-current="page"]')].map((a) => a.textContent));
    throw failure(this, `Expected the link "${name}" to be marked as the current page, but it is not (aria-current: ${current || '(none)'}). Marked: ${listed(marked)}.`, 'The router\'s navigation links set aria-current="page" on the link to the page the browser shows. A plain link never does.');
  }
  if (not && current === 'page') {
    throw failure(this, `Expected the link "${name}" not to be marked as the current page, but it is (aria-current="page" on ${this.page.url()}).`, 'Its page is the one the browser shows.');
  }
});

/**
 * Hold back the server's answers for a page's data and for forms, so a
 * scenario can look at the page while it waits (a pending link, a loading
 * state, an optimistic change). "When the server's answers come through" lets
 * them go.
 *
 * Example #1: Given the server's answers are held back
 * Example #2: And the server's answers are held back
 * Example #3: When the server's answers are held back
 * Example #4: Given the answers of the server are held back
 * Example #5: And the answers of the server are held back
 */
Given(/^the (?:server's answers|answers of the server) are held back$/, async function () {
  await pageReady(this);
  await holdAnswers(this);
});

/**
 * Let the server's answers held back come through, and wait until the page is
 * ready again.
 *
 * Example #1: When the server's answers come through
 * Example #2: And the server's answers come through
 * Example #3: Then the server's answers come through
 * Example #4: When the answers of the server come through
 * Example #5: And the answers of the server come through
 */
When(/^the (?:server's answers|answers of the server) come through$/, { timeout: 60000 }, async function () {
  const held = await releaseAnswers(this);
  if (!held) {
    throw failure(this, 'Expected answers of the server held back, but none were.', 'Hold them first: "Given the server\'s answers are held back".');
  }
  await pageReady(this, { strict: true });
});

/**
 * Start to follow a link and do not wait for its page: the scenario looks at
 * the page while the new page loads (with the server's answers held back).
 *
 * Example #1: When I start to follow the link "Ivy Example"
 * Example #2: And I start to follow the link "Oak Example"
 * Example #3: When we start to follow the link "Ivy Example"
 * Example #4: When I start to click the link "About"
 * Example #5: And we start to click the link "Elm Example"
 */
When(/^(I |we )*start to (?:follow|click) the link "([^"]+)"$/, async function (pronounCase, name) {
  await pageReady(this);
  const locator = await link(this, name);
  await personClick(this, locator, `the link "${name}"`);
});

/**
 * A link whose page is loading: the router is on its way to the link's
 * address. With "not", it is not (the router is idle, or on its way elsewhere).
 *
 * Example #1: Then the link "Ivy Example" should be pending
 * Example #2: Then the link "Oak Example" should not be pending
 * Example #3: And the link "Ivy Example" should be pending
 * Example #4: But the link "Elm Example" should not be pending
 * Example #5: And the link "Oak Example" should be pending
 */
Then(/^the link "([^"]+)" should( not)* be pending$/, async function (name, not) {
  const locator = await link(this, name);
  const href = await locator.getAttribute('href');
  const target = pathOf(new URL(href, this.page.url()).href);
  const read = () => this.page.evaluate(() => {
    const r = window.__reactRouterDataRouter;
    const n = r && r.state.navigation;
    return n && n.state !== 'idle' && n.location ? n.location.pathname.replace(/\/+$/, '') || '/' : '';
  }).catch(() => '');
  const going = await eventually(this, read, (p) => (not ? p !== target : p === target), not ? 300 : budget(this));
  if (!not && going !== target) {
    throw failure(this, `Expected the link "${name}" (${href}) to be pending, but the router ${going ? `is on its way to ${going}` : 'is idle'}.`, 'A link is pending from the click until its page\'s data has come. With a fast server that is a moment: hold the answers back first ("Given the server\'s answers are held back"), then "When I start to follow the link".');
  }
  if (not && going === target) {
    throw failure(this, `Expected the link "${name}" (${href}) not to be pending, but the router is on its way to it.`, 'Wait for the page to finish loading first.');
  }
});

/**
 * The page waits for the server: a navigation or a form of the page has not
 * had its answer yet.
 *
 * Example #1: Then the page should be waiting for the server
 * Example #2: And the page should be waiting for the server
 * Example #3: Then the page should not be waiting for the server
 * Example #4: But the page should not be waiting for the server
 * Example #5: Then the page should still be waiting for the server
 */
Then(/^the page should( not)*( still)* be waiting for the server$/, async function (not, still) {
  const busy = not ? await pageReady(this) : await eventually(this, () => pendingWork(this), (b) => /navigation|background|loaded again|still loading/.test(b));
  const waiting = /navigation|background|loaded again|still loading/.test(busy);
  if (!not && !waiting) {
    throw failure(this, `Expected the page to be waiting for the server, but it is not (${this.page.url()}).`, 'With a fast server an answer comes at once: hold the answers back first ("Given the server\'s answers are held back").');
  }
  if (not && waiting) {
    throw failure(this, `Expected the page not to be waiting for the server, but it is: ${busy}.`, 'An answer that never comes is a fault of the app or of the network: check the server.');
  }
});

/**
 * Wait until the page has finished loading: the router idle, no form waiting.
 *
 * Example #1: When I wait for the page to finish loading
 * Example #2: And I wait for the page to finish loading
 * Example #3: When we wait for the page to finish loading
 * Example #4: Then I wait for the page to finish loading
 * Example #5: And we wait for the page to finish loading
 */
When(/^(I |we )*wait for the page to finish loading$/, { timeout: 60000 }, async function (pronounCase) {
  await pageReady(this, { strict: true });
});

/**
 * A part of the page shows its loading state: an element marked busy
 * (aria-busy="true") or carrying the class "loading". With "no part", none
 * does.
 *
 * Example #1: Then a part of the page should show its loading state
 * Example #2: Then no part of the page should show its loading state
 * Example #3: And a part of the page should show its loading state
 * Example #4: But no part of the page should show its loading state
 * Example #5: Then the "#detail" part of the page should show its loading state
 */
Then(/^(a|no|the) (?:"([^"]+)" )?part of the page should show its loading state$/, async function (which, selector) {
  const read = () => this.page.evaluate((selector) => {
    const nodes = selector ? [...document.querySelectorAll(selector)] : [...document.querySelectorAll('[aria-busy="true"], .loading')];
    return nodes.filter((n) => n.getAttribute('aria-busy') === 'true' || n.classList.contains('loading'))
      .map((n) => n.id ? `#${n.id}` : n.tagName.toLowerCase() + (n.className ? `.${String(n.className).split(' ')[0]}` : ''));
  }, selector || null).catch(() => []);
  if (which === 'no') {
    await pageReady(this);
    await frames(this);
    const parts = await read();
    if (parts.length) throw failure(this, `Expected no part of the page to show its loading state, but these do: ${listed(parts)}.`, 'A part shows it while its data loads; it stops when the page is ready. One that never stops is a fault of the app.');
    return;
  }
  const parts = await eventually(this, read, (p) => p.length > 0);
  if (!parts.length) {
    throw failure(this, `Expected ${selector ? `the "${selector}" part` : 'a part'} of the page to show its loading state (aria-busy="true" or the class "loading"), but none does (${this.page.url()}).`, 'A loading state shows while the page waits for the server: hold the answers back first ("Given the server\'s answers are held back"), then start the navigation.');
  }
});

/**
 * How the address bar changed last: a new entry of the history (a push), or
 * the last entry replaced (a search box that keeps the address in step with
 * what a person types, without filling the history).
 *
 * Example #1: Then the last change of the address should add a history entry
 * Example #2: Then the last change of the address should replace the history entry
 * Example #3: And the last change of the address should add a history entry
 * Example #4: And the last change of the address should replace the history entry
 * Example #5: But the last change of the address should replace the history entry
 */
Then(/^the last change of the address should (add|replace) (?:a|the) history entry$/, async function (how) {
  await pageReady(this);
  const commits = (await addressCommits(this)).filter((c) => c.how !== 'popstate');
  const last = commits[commits.length - 1];
  if (!last) {
    throw failure(this, `Expected the address to have changed on the client, but it did not since this page loaded (${this.page.url()}).`, 'The router changes the address on a client-side navigation. A full page load starts the record again.');
  }
  const want = how === 'add' ? 'pushState' : 'replaceState';
  if (last.how !== want) {
    throw failure(this, `Expected the last change of the address (${shortUrl(last.url)}) to ${how} ${how === 'add' ? 'a' : 'the'} history entry, but it ${last.how === 'pushState' ? 'added one' : 'replaced the last one'}.`, 'A link or a form adds an entry; `replace` on a link, a form or a submit() call replaces the last one.');
  }
});
