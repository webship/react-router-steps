'use strict';

// The error pages: a 404 (no route, or a record that is not there), an error
// page with its status, the words it shows, the details of an error (shown
// by the development server, never in production), and the route whose error
// boundary caught it.

const { Then } = require('@cucumber/cucumber');
const {
  failure,
  listed,
  clean,
  appInfo,
  pageReady,
  lastDocument,
  eventually,
} = require('./react-router-helpers');

/** The status of the error the page shows: the router's error, else the document's status. */
async function errorStatus(world) {
  await pageReady(world);
  const info = await appInfo(world);
  const routerStatus = info.errorStatus.find((s) => s > 0);
  if (routerStatus) return { status: routerStatus, info };
  const doc = lastDocument(world.page);
  if (info.errors.length) return { status: doc && doc.status >= 400 ? doc.status : 500, info };
  return { status: doc ? doc.status : 0, info };
}

/**
 * The page is the app's 404 page: the router has an error with the status 404
 * (no route for the address, or a loader that threw a 404 for a record that
 * is not there), or the server answered the document with 404.
 *
 * Example #1: Then I should be on a 404 page
 * Example #2: And I should be on a 404 page
 * Example #3: Then we should be on a 404 page
 * Example #4: But I should be on a 404 page
 * Example #5: Then I should be on a "404" page
 */
Then(/^(I |we )*should be on a "?404"? page$/, async function (pronounCase) {
  const { status, info } = await errorStatus(this);
  if (status !== 404) {
    throw failure(this, `Expected a 404 page, but ${this.page.url()} ${status ? `has the status ${status}` : 'has no error'}${info.errors.length ? ` (the router's error is caught by ${listed(info.errors)})` : ''}.`, 'A 404 comes from an address no route matches, or from a loader that throws `new Response("Not Found", { status: 404 })` (or `data(null, { status: 404 })`).');
  }
});

/**
 * The page is an error page with a status: the router's error, or the status of
 * the document (500 for an error a loader threw).
 *
 * Example #1: Then I should be on an error page with the status 500
 * Example #2: And I should be on an error page with the status 404
 * Example #3: Then we should be on an error page with the status 500
 * Example #4: But I should be on an error page with the status 403
 * Example #5: Then I should be on an error page with the status code 500
 */
Then(/^(I |we )*should be on an error page with the status( code)* (\d{3})$/, async function (pronounCase, code, expected) {
  const { status, info } = await errorStatus(this);
  if (!info.errors.length && status < 400) {
    throw failure(this, `Expected an error page with the status ${expected}, but ${this.page.url()} is no error page (status ${status || 'unknown'}).`, 'An error page is the error boundary the router shows for an error of a loader, an action or a render.');
  }
  if (status !== Number(expected)) {
    throw failure(this, `Expected an error page with the status ${expected}, but it has the status ${status}.`, 'An error thrown as a Response keeps its status; any other error is a 500.');
  }
});

/**
 * Words the error page shows (its heading or its text).
 *
 * Example #1: Then the error page should show "Oops!"
 * Example #2: And the error page should show "An unexpected error occurred."
 * Example #3: Then the error page should show "The requested page could not be found."
 * Example #4: But the error page should show "404"
 * Example #5: And the error page should show "Oops!"
 */
Then(/^the error page should show "([^"]+)"$/, async function (expected) {
  await pageReady(this);
  const info = await appInfo(this);
  const read = () => this.page.locator('body').innerText().then(clean).catch(() => '');
  const text = await eventually(this, read, (t) => t.includes(clean(expected)));
  if (!info.errors.length && !(lastDocument(this.page) && lastDocument(this.page).status >= 400)) {
    throw failure(this, `Expected an error page, but ${this.page.url()} is no error page.`, 'Open an address that fails first.');
  }
  if (!text.includes(clean(expected))) {
    throw failure(this, `Expected the error page to show "${expected}", but it shows "${text.slice(0, 200)}".`, 'The words come from the error boundary that caught the error (the root route\'s ErrorBoundary, or one of a route below it).');
  }
});

/**
 * The details of an error (its message and its stack trace) on the error
 * page: shown by the development server, never in production, where the page
 * says only that an error happened.
 *
 * Example #1: Then the page should not show the details of the error
 * Example #2: Then the page should show the details of the error
 * Example #3: And the page should not show the details of the error
 * Example #4: But the page should not show the details of the error
 * Example #5: And the page should show the details of the error
 */
Then(/^the page should( not)* show the details of the error$/, async function (not) {
  await pageReady(this);
  const details = await this.page.evaluate(() => {
    const text = document.body.innerText || '';
    const stack = /\n\s+at\s+\S+.*\(?(?:file|https?|\/)[^\s)]*:\d+:\d+\)?/.test(text) || /\bat [\w.<>$]+ \(.*:\d+:\d+\)/.test(text);
    const pre = [...document.querySelectorAll('pre')].map((p) => p.innerText).filter((t) => /:\d+:\d+/.test(t));
    return { stack: stack || pre.length > 0, sample: (pre[0] || '').slice(0, 160) };
  }).catch(() => ({ stack: false, sample: '' }));
  if (!not && !details.stack) {
    throw failure(this, `Expected the error page to show the details of the error (its stack trace), but it shows none (${this.page.url()}).`, 'Only the development server shows them: in production the app hides an error\'s message and stack. Check how the app is served.');
  }
  if (not && details.stack) {
    throw failure(this, `Expected the error page to hide the details of the error, but it shows a stack trace: "${details.sample}".`, 'A production build never shows them: the app is served by the development server, or the error boundary prints the stack whatever the mode.');
  }
});

/**
 * The route whose error boundary caught the error: its id in the app's
 * routes ("root", "routes/contact", …).
 *
 * Example #1: Then the error should have been caught by the "root" route
 * Example #2: And the error should have been caught by the "root" route
 * Example #3: Then the error should have been caught by the "routes/contact" route
 * Example #4: But the error should have been caught by the "layouts/sidebar" route
 * Example #5: Then the error should be caught by the "root" route
 */
Then(/^the error should (?:have been|be) caught by the "([^"]+)" route$/, async function (routeId) {
  await pageReady(this);
  const info = await appInfo(this);
  if (!info.errors.length) {
    throw failure(this, `Expected an error caught by the "${routeId}" route, but the router has no error (${this.page.url()}).`, 'Open an address that fails first.');
  }
  if (!info.errors.includes(routeId)) {
    throw failure(this, `Expected the error to be caught by the "${routeId}" route, but it was caught by ${listed(info.errors)}.`, 'An error goes up to the nearest route that exports an ErrorBoundary; the root route catches what no other does.');
  }
});
