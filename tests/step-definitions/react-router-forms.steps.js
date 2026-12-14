'use strict';

// Forms and actions: sending a form and waiting for its answer, a form sent in
// the background (without leaving the page) and its optimistic change, a form
// sent without a full page reload, the error the action writes beside a field,
// the status the server refused a form with, a form that was not sent (a
// confirmation dismissed), and the one-time message a page shows after a form.

const { Then, When } = require('@cucumber/cucumber');
const {
  budget,
  clean,
  failure,
  listed,
  shortUrl,
  requests,
  documentId,
  pageReady,
  afterAction,
  personClick,
  buttonByName,
  visibleNames,
  fieldByLabel,
  pageMessages,
  open,
  eventually,
} = require('./react-router-helpers');

/** A button by its name, or a failure that lists the buttons of the page. */
async function button(world, name) {
  const locator = await buttonByName(world, name);
  if (!(await locator.count())) {
    throw failure(world, `Expected a button "${name}", but the page has none (${world.page.url()}). Its buttons: ${listed(await visibleNames(world, 'button'))}.`, 'A button is found by the words a person reads on it, or its accessible name (aria-label).');
  }
  return locator;
}

/** Remember what the page had sent and loaded before a form, to tell what the form did. */
async function before(world) {
  const state = requests(world.page);
  return { actions: state.started.action, documents: state.documents.length, answers: state.answers.length, doc: await documentId(world), url: world.page.url() };
}

/**
 * Press a button of a form and wait for the form's answer: the action's
 * answer, a redirect and the new page, or the page's data loaded again. A
 * confirmation the app asks for is answered as the scenario said before ("I
 * will accept the next dialog"); a form the app did not send is no failure
 * here ("the form should not have been sent" says so).
 *
 * Example #1: When I send the form with "Save"
 * Example #2: And I send the form with "Log in"
 * Example #3: When we send the form with "Save"
 * Example #4: When I send the form with "Delete"
 * Example #5: And we send the form with "New"
 */
When(/^(I |we )*send the form with "([^"]+)"$/, { timeout: 60000 }, async function (pronounCase, name) {
  await pageReady(this);
  this.__formBefore = await before(this);
  const locator = await button(this, name);
  await afterAction(this, () => personClick(this, locator, `the button "${name}"`));
});

/**
 * Press a button of a form sent in the background (the router's fetcher): the
 * page stays where it is, and the step waits until the form's answer has come
 * and the page's data was loaded again.
 *
 * Example #1: When I press "Add to favorites" without leaving the page
 * Example #2: And I press "Remove from favorites" without leaving the page
 * Example #3: When we press "Add to favorites" without leaving the page
 * Example #4: Then I press "Remove from favorites" without leaving the page
 * Example #5: And we press "Remove from favorites" without leaving the page
 */
When(/^(I |we )*press "([^"]+)" without leaving the page$/, { timeout: 60000 }, async function (pronounCase, name) {
  await pageReady(this);
  const was = await before(this);
  this.__formBefore = was;
  const locator = await button(this, name);
  await afterAction(this, () => personClick(this, locator, `the button "${name}"`));
  if (this.page.url() !== was.url || (await documentId(this)) !== was.doc) {
    throw failure(this, `Expected the button "${name}" to send its form without leaving the page, but the browser went to ${this.page.url()}.`, 'A form sent in the background (a fetcher form) keeps the page; a plain form of the router moves to the action\'s page or its redirect.');
  }
  if (requests(this.page).started.action === was.actions) {
    throw failure(this, `Expected the button "${name}" to send a form to the server, but no form was sent.`, 'Check that the button is in a form with method="post", and that the page is hydrated.');
  }
});

/**
 * Press a button and do not wait for the answer: the scenario looks at the page
 * while the form is on its way (an optimistic change, a busy button), with the
 * server's answers held back.
 *
 * Example #1: When I start to press "Add to favorites"
 * Example #2: And I start to press "Remove from favorites"
 * Example #3: When we start to press "Save"
 * Example #4: When I start to press "Log in"
 * Example #5: And we start to press "Add to favorites"
 */
When(/^(I |we )*start to press "([^"]+)"$/, async function (pronounCase, name) {
  await pageReady(this);
  this.__formBefore = await before(this);
  const locator = await button(this, name);
  await personClick(this, locator, `the button "${name}"`);
});

/**
 * The last form went to the server on the client: no new document was loaded
 * for it (the router sent it with fetch and drew the answer itself).
 *
 * Example #1: Then the form should have been sent without a full page reload
 * Example #2: And the form should have been sent without a full page reload
 * Example #3: But the form should have been sent without a full page reload
 * Example #4: Then the last form should have been sent without a full page reload
 * Example #5: And the last form should have been sent without a full page reload
 */
Then(/^the( last)* form should have been sent without a full page reload$/, async function (last) {
  const was = this.__formBefore;
  if (!was) throw failure(this, 'Expected a form sent earlier in the scenario, but none was.', 'Send one first: "When I send the form with "Save"".');
  await pageReady(this);
  const state = requests(this.page);
  if (state.started.action === was.actions) {
    throw failure(this, `Expected the form to have been sent to the server with fetch, but no form request was made (${this.page.url()}).`, 'Either the browser sent the form itself (a full page load: the page was not hydrated, or the form is a plain <form>), or the app refused it before sending (a dismissed confirmation, the browser\'s own checks).');
  }
  if ((await documentId(this)) !== was.doc) {
    throw failure(this, `Expected the form to have been sent without a full page reload, but the browser loaded a new document (${this.page.url()}).`, 'A form of the router (<Form>) is sent with fetch once the page is hydrated; a plain <form> loads a new document.');
  }
});

/**
 * The last form was not sent: no request went to the server for it (a
 * confirmation dismissed, a check of the page that stopped it).
 *
 * Example #1: Then the form should not have been sent
 * Example #2: And the form should not have been sent
 * Example #3: But the form should not have been sent
 * Example #4: Then the last form should not have been sent
 * Example #5: And the last form should not have been sent
 */
Then(/^the( last)* form should not have been sent$/, async function (last) {
  const was = this.__formBefore;
  if (!was) throw failure(this, 'Expected a form pressed earlier in the scenario, but none was.', 'Press one first: "When I send the form with "Delete"".');
  await pageReady(this);
  const state = requests(this.page);
  const sentWithFetch = state.started.action - was.actions;
  const posted = state.documents.slice(was.documents).filter((d) => d.method === 'POST').length;
  if (sentWithFetch || posted || this.page.url() !== was.url) {
    throw failure(this, `Expected the form not to have been sent, but ${sentWithFetch + posted} request(s) went to the server for it and the page is now ${shortUrl(this.page.url())}.`, 'A confirmation the app asks for is answered as the scenario says before the press: "Given I will dismiss the next dialog".');
  }
});

/**
 * The server refused the last form with a status (a 400 for the errors of a
 * form's checks): the status of the last answer of an action.
 *
 * Example #1: Then the server should have refused the form with the status 400
 * Example #2: And the server should have refused the form with the status 400
 * Example #3: Then the server should have refused the form with the status 422
 * Example #4: But the server should have refused the form with the status 400
 * Example #5: And the server should have refused the last form with the status 400
 */
Then(/^the server should have refused the( last)* form with the status (\d{3})$/, async function (last, status) {
  await pageReady(this);
  const answers = requests(this.page).answers.filter((a) => a.kind === 'action');
  const answer = answers[answers.length - 1];
  const docs = requests(this.page).documents.filter((d) => d.method === 'POST');
  const doc = docs[docs.length - 1];
  const got = answer ? answer.status : (doc ? doc.status : 0);
  if (got !== Number(status)) {
    throw failure(this, `Expected the server to refuse the form with the status ${status}, but ${got ? `it answered ${got}${answer ? ` (${shortUrl(answer.url)})` : ''}` : 'no form was sent to it'}.`, 'The status is the one the action answers with: `data({ errors }, { status: 400 })` for the errors of the form\'s checks; a redirect after a form that passed shows as 202 or 204 with the redirect inside.');
  }
});

/**
 * The error the form's checks wrote beside a field (found by its label): the
 * element the field names with aria-describedby or aria-errormessage, else the
 * first error the form shows after the field and before the next field.
 *
 * Example #1: Then the field "Twitter" should show the error "A Twitter handle starts with @."
 * Example #2: And the field "Avatar URL" should show the error "An avatar URL starts with https://."
 * Example #3: Then the field "Username:" should show the error "Enter your username."
 * Example #4: And the field "Password:" should show the error "Enter your password."
 * Example #5: Then the field "First name" should show the error "Enter a first or a last name."
 */
Then(/^the field "([^"]+)" should show the error "([^"]+)"$/, async function (label, expected) {
  await pageReady(this);
  const field = await fieldByLabel(this, label);
  if (!(await field.count())) {
    throw failure(this, `Expected a field "${label}", but the page has none (${this.page.url()}).`, 'A field is found by its label, its placeholder or its name.');
  }
  const read = () => field.evaluate((el) => {
    const texts = [];
    for (const attr of ['aria-describedby', 'aria-errormessage']) {
      for (const id of (el.getAttribute(attr) || '').split(/\s+/).filter(Boolean)) {
        const node = document.getElementById(id);
        if (node) texts.push(node.textContent);
      }
    }
    // The field's own block (its label, or the element that holds the field), then what follows it up to the next field.
    const isError = (n) => n.matches && (n.matches('[role="alert"], .error, .invalid-feedback, .field-error, em, [aria-live]') || !!n.querySelector('[role="alert"], .error, .invalid-feedback, .field-error'));
    let block = el.closest('label') || el.parentElement;
    const form = el.closest('form') || document.body;
    while (block && block.parentElement && block.parentElement !== form && block.parentElement.querySelectorAll('input, select, textarea').length === 1) block = block.parentElement;
    for (const n of block.querySelectorAll('[role="alert"], .error, .invalid-feedback, .field-error')) texts.push(n.textContent);
    for (let n = block.nextElementSibling; n; n = n.nextElementSibling) {
      if (n.matches('input, select, textarea, label') || n.querySelector('input:not([type="hidden"]), select, textarea')) break;
      if (isError(n)) texts.push(n.textContent);
    }
    return texts.map((t) => (t || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  }).catch(() => []);
  const texts = await eventually(this, read, (t) => t.some((x) => x.includes(clean(expected))));
  if (!texts.some((x) => x.includes(clean(expected)))) {
    throw failure(this, `Expected the field "${label}" to show the error "${expected}", but it shows ${listed(texts)}.`, 'The error is read from the element the field names with aria-describedby, else from the error the form shows right after the field. The words come from the action\'s checks.');
  }
});

/**
 * A message of the page: an alert, a status message or a live region, as an
 * app announces what happened (the one-time message after a form, the error of
 * a login).
 *
 * Example #1: Then I should see the message "Contact saved."
 * Example #2: Then I should see the message "Invalid username/password"
 * Example #3: And I should see the message "Contact deleted."
 * Example #4: Then we should see the message "Contact saved."
 * Example #5: But I should not see the message "Contact saved."
 */
Then(/^(I |we )*should( not)* see the message "([^"]+)"$/, async function (pronounCase, not, expected) {
  await pageReady(this);
  const read = () => pageMessages(this);
  const messages = await eventually(this, read, (m) => (not ? !m.some((x) => x.includes(clean(expected))) : m.some((x) => x.includes(clean(expected)))), not ? 300 : budget(this));
  const shown = messages.some((x) => x.includes(clean(expected)));
  if (!not && !shown) {
    throw failure(this, `Expected the message "${expected}", but the page's messages are ${listed(messages)} (${this.page.url()}).`, 'A message is read from the alerts, the status messages and the live regions of the page (role="alert", role="status", aria-live).');
  }
  if (not && shown) {
    throw failure(this, `Expected no message "${expected}", but the page shows it (${this.page.url()}).`, 'A one-time message is shown on the next page only; a reload drops it.');
  }
});

/**
 * A one-time message: the page shows it, and once the page is loaded again it
 * is gone (the server keeps it in the session for one page only).
 *
 * Example #1: Then the message "Contact saved." should be shown only once
 * Example #2: And the message "Contact deleted." should be shown only once
 * Example #3: Then the message "Contact deleted." should be shown only once
 * Example #4: But the message "Contact saved." should be shown only once
 * Example #5: And the message "Contact saved." should be shown just once
 */
Then(/^the message "([^"]+)" should be shown (?:only|just) once$/, { timeout: 60000 }, async function (expected) {
  await pageReady(this);
  const first = await eventually(this, () => pageMessages(this), (m) => m.some((x) => x.includes(clean(expected))));
  if (!first.some((x) => x.includes(clean(expected)))) {
    throw failure(this, `Expected the message "${expected}", but the page's messages are ${listed(first)} (${this.page.url()}).`, 'Send the form that sets it first.');
  }
  await open(this, this.page.url());
  const again = await pageMessages(this);
  if (again.some((x) => x.includes(clean(expected)))) {
    throw failure(this, `Expected the message "${expected}" to be gone after the page was loaded again, but it is still shown.`, 'A one-time (flash) message is removed from the session when a page reads it: the loader that reads it must commit the session (Set-Cookie).');
  }
});

/**
 * Type into a field key by key, as a person does, after what it holds, and
 * wait until the page is ready: a field that sends its form on each change (a
 * search box) has its last answer drawn.
 *
 * Example #1: When I type "exam" into the field "Search contacts"
 * Example #2: And I type "ple" into the field "Search contacts"
 * Example #3: When we type "Ivy" into the field "Search contacts"
 * Example #4: When I type "Oak" into the field "Search contacts"
 * Example #5: And we type "x" into the field "Search contacts"
 */
When(/^(I |we )*type "([^"]*)" into the field "([^"]+)"$/, { timeout: 60000 }, async function (pronounCase, text, label) {
  await pageReady(this);
  const field = await fieldByLabel(this, label);
  if (!(await field.count())) {
    throw failure(this, `Expected a field "${label}", but the page has none (${this.page.url()}).`, 'A field is found by its label, its placeholder or its name.');
  }
  await personClick(this, field, `the field "${label}"`);
  await field.press('End');
  await afterAction(this, () => field.pressSequentially(text));
});
