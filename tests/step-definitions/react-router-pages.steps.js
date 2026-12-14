'use strict';

// The page as a whole: ready (loaded, hydrated, the router idle), hydrated,
// free of hydration errors, served as a production build or by the development
// server, the release it runs, rendered on the server, and pre-rendered at
// build time.

const { Then, When } = require('@cucumber/cucumber');
const { onNewPage } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  failure,
  listed,
  requests,
  consoleOf,
  hydrationErrors,
  documentScript,
  appInfo,
  pendingWork,
  pageReady,
  lastDocument,
  eventually,
} = require('./react-router-helpers');

onNewPage(async (world, page) => {
  await page.addInitScript(documentScript);
  // The requests and the console of a page are kept from the moment it opens.
  requests(page);
  consoleOf(page);
});

const NOT_AN_APP_HINT = 'The page carries no context of the framework (window.__reactRouterContext): it is not a page of an app in framework mode, or its scripts did not load. Check launchUrl in cucumber.js and the browser console.';

/**
 * Wait until the page is ready: loaded and hydrated, its router idle (no
 * navigation, no reload of its data) and no form of the page waiting for the
 * server. Fails with what the page was still doing when the time ran out.
 *
 * Example #1: When I wait for the page to be ready
 * Example #2: And I wait for the page to be ready
 * Example #3: When we wait for the page to be ready
 * Example #4: Then I wait for the page to be ready
 * Example #5: Given we wait for the page to be ready
 */
When(/^(I |we )*wait for the page to be ready$/, { timeout: 60000 }, async function (pronounCase) {
  await pageReady(this, { strict: true });
});

/**
 * The app has taken the server's HTML over: the framework's router is on the
 * page and React's fiber is on the <body>. With "not", the page still shows
 * only the server's HTML.
 *
 * Example #1: Then I should see a hydrated page
 * Example #2: Then we should see a hydrated page
 * Example #3: And I should see a hydrated page
 * Example #4: Then I should not see a hydrated page
 * Example #5: But we should not see a hydrated page
 */
Then(/^(I |we )*should( not)* see a hydrated page$/, async function (pronounCase, not) {
  const info = await appInfo(this);
  if (!info.app) throw failure(this, `Expected a page of the app, but ${this.page.url()} is not one.`, NOT_AN_APP_HINT);
  const read = async () => !(await pendingWork(this)).includes('not hydrated') && !(await pendingWork(this)).includes('has not started');
  const hydrated = await eventually(this, read, (h) => (not ? !h : h), not ? 300 : budget(this));
  if (!not && !hydrated) {
    throw failure(this, `Expected the page to be hydrated, but after ${budget(this)} ms it still shows only the server's HTML (${this.page.url()}): ${await pendingWork(this)}.`, 'A script that did not load, or an error thrown while hydrating, stops it: check the browser console.');
  }
  if (not && hydrated) {
    throw failure(this, `Expected the page to show only the server's HTML, but the app has hydrated it (${this.page.url()}).`, 'This holds with JavaScript turned off, or before the app\'s scripts ran.');
  }
});

/**
 * No hydration error in the browser console: the HTML of the server and the
 * first render in the browser are the same.
 *
 * Example #1: Then there should be no hydration errors
 * Example #2: And there should be no hydration errors
 * Example #3: Then there should be no hydration error
 * Example #4: But there should be no hydration errors
 * Example #5: Then there should be no hydration errors on the page
 */
Then(/^there should be no hydration errors?( on the page)*$/, async function (onThePage) {
  await pageReady(this);
  const errors = hydrationErrors(this.page);
  if (errors.length) {
    throw failure(this, `Expected no hydration error, but the browser console has ${errors.length}: ${listed(errors.map((e) => e.slice(0, 160)))}.`, 'The server rendered different HTML than the first render in the browser: a date, a random value or a check of `window` in a component is the usual cause.');
  }
});

/**
 * How the app is served: as a production build, or by the development server
 * (its live-reload client is on the page).
 *
 * Example #1: Then the site should be served as a production build
 * Example #2: Then the site should be served by the development server
 * Example #3: And the site should be served as a production build
 * Example #4: And the site should be served by the development server
 * Example #5: But the site should be served as a production build
 */
Then(/^the site should be served (as a production build|by the development server)$/, async function (how) {
  await pageReady(this);
  const info = await appInfo(this);
  if (!info.app) throw failure(this, `Expected a page of the app, but ${this.page.url()} is not one.`, NOT_AN_APP_HINT);
  const wantDevelopment = how.includes('development');
  if (info.development !== wantDevelopment) {
    throw failure(this, `Expected the site to be served ${how}, but it is served ${info.development ? 'by the development server (its live-reload client is on the page)' : 'as a production build'}.`, 'The production build comes from the build command and the server that serves it; the development server loads the live-reload client into every page. Check how the app was started.');
  }
});

/**
 * The page runs on a release line of the framework: its major version, as the
 * page says it (window.__reactRouterVersion).
 *
 * Example #1: Then the page should run on the release "8"
 * Example #2: Then the page should run on the release "7"
 * Example #3: And the page should run on the release "8"
 * Example #4: But the page should run on the release "7"
 * Example #5: Then the page should run on the release line "8"
 */
Then(/^the page should run on the release( line)* "([^"]+)"$/, async function (line, version) {
  await pageReady(this);
  const info = await appInfo(this);
  if (!info.app) throw failure(this, `Expected a page of the app, but ${this.page.url()} is not one.`, NOT_AN_APP_HINT);
  const major = String(version).split('.')[0];
  if (String(info.version).split('.')[0] !== major) {
    throw failure(this, `Expected the page to run on the release ${version}, but it runs on ${info.version || 'a release that does not say'}.`, 'The page says its major version in window.__reactRouterVersion. Check the release the app installed (package.json, the lock file).');
  }
});

/**
 * The page was rendered on the server: the document the server sent already
 * held the page's content, and the app runs with server rendering on. With
 * "only in the browser", the app is a single-page app.
 *
 * Example #1: Then the page should be rendered on the server
 * Example #2: Then the page should be rendered only in the browser
 * Example #3: And the page should be rendered on the server
 * Example #4: But the page should be rendered on the server
 * Example #5: And the page should be rendered only in the browser
 */
Then(/^the page should be rendered (on the server|only in the browser)$/, async function (where) {
  await pageReady(this);
  const info = await appInfo(this);
  if (!info.app) throw failure(this, `Expected a page of the app, but ${this.page.url()} is not one.`, NOT_AN_APP_HINT);
  const wantServer = where === 'on the server';
  if (info.ssr !== wantServer || (wantServer && info.spa)) {
    throw failure(this, `Expected the page to be rendered ${where}, but the app runs with server rendering ${info.ssr && !info.spa ? 'on' : 'off'}.`, 'The `ssr` setting of react-router.config.ts decides it (window.__reactRouterContext.ssr says it on the page).');
  }
});

/**
 * The page was pre-rendered at build time: the server sent it as a file of the
 * build (an answer with the Last-Modified header of a file), not a page
 * rendered for this request.
 *
 * Example #1: Then the page should be prerendered
 * Example #2: Then the page should not be prerendered
 * Example #3: And the page should be prerendered
 * Example #4: But the page should not be prerendered
 * Example #5: Then the page should be pre-rendered
 */
Then(/^the page should( not)* be pre-?rendered$/, async function (not) {
  await pageReady(this);
  const doc = lastDocument(this.page);
  if (!doc) throw failure(this, `Expected a page the browser loaded, but no document was loaded since the scenario began (${this.page.url()}).`, 'Open the page with "Given I am on" or "When I go to" first.');
  const file = !!doc.headers['last-modified'];
  if (!not && !file) {
    throw failure(this, `Expected ${doc.url} to be pre-rendered, but the server rendered it for this request (its answer has no Last-Modified header).`, 'A page is pre-rendered when the `prerender` setting of react-router.config.ts lists its path and the server serves the build\'s files first.');
  }
  if (not && file) {
    throw failure(this, `Expected ${doc.url} to be rendered for this request, but the server sent a file of the build (Last-Modified: ${doc.headers['last-modified'] || '(none)'}).`, 'The `prerender` setting of react-router.config.ts lists this path.');
  }
});
