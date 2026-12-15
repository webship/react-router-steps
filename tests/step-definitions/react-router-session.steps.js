'use strict';

// The session of an app with a login form and a cookie session: logging in by
// a handle of the users registry (a session taken over when the account
// already has one), through the form, or with a user name and a password;
// filling in the form without sending it; logging out; who is signed in; the
// login form, and where it sends a person back to.
//
// Accounts are configuration, not test data: they are listed in cucumber.js
// (`worldParameters.users`) and created once by the build of the app. A
// feature never creates or deletes users. Who is signed in is read from the
// part of the page that says it (`worldParameters.session.selector`).

const { Given, Then, When } = require('@cucumber/cucumber');
const {
  budget,
  clean,
  failure,
  listed,
  pathOf,
  currentPath,
  pageReady,
  afterAction,
  personClick,
  open,
  resolveUser,
  loginPath,
  logoutPath,
  sessionSelector,
  loginForm,
  LOGIN_HINT,
  sessionText,
  openLoginForm,
  fillLogin,
  submitLogin,
  logInAs,
  forgetSession,
  eventually,
} = require('./react-router-helpers');

/**
 * Log in as an account of the users registry (`worldParameters.users` in
 * cucumber.js), by its handle. An account that logged in earlier in the run
 * takes its session over; otherwise the step logs in through the login form.
 *
 * Example #1: Given I am a logged in user with the "administrator" user
 * Example #2: Given we are a logged in user with the "editor" user
 * Example #3: Given I am a logged in user with "administrator"
 * Example #4: And I am a logged in user with the "editor" user
 * Example #5: Given we are a logged in user with the "administrator" user
 */
Given(/^(I am |we are )*a logged in user with( the)* "([^"]*)"( user)*$/, { timeout: 120000 }, async function (pronounCase, theCase, handle, userCase) {
  await logInAs(this, handle);
});

/**
 * Log in through the login form as an account of the users registry, always
 * through the form (no session taken over), and check the app let it in.
 *
 * Example #1: When I log in as "administrator" with the login form
 * Example #2: And I log in as "editor" with the login form
 * Example #3: When we log in as "administrator" with the login form
 * Example #4: Then I log in as "editor" with the login form
 * Example #5: And we log in as "administrator" with the login form
 */
When(/^(I |we )*log in as "([^"]+)" with the login form$/, { timeout: 120000 }, async function (pronounCase, handle) {
  const user = resolveUser(this, handle);
  const error = await submitLogin(this, user.login, user.password);
  if (error) {
    throw failure(this, `Could not log in as "${handle}" (${user.login}) with the login form: ${error}`, 'Check the user name and the password of the account in worldParameters.users, and that the build of the app created the account.');
  }
  forgetSession(this);
});

/**
 * Log in with a user name and a password as written: for the refusals of the
 * login form (a wrong password, an unknown user). The browser ends where the
 * app sends it: the login page with its message, or the page after a login.
 *
 * Example #1: When I log in with the username "editor" and the password "wrong-password"
 * Example #2: And I log in with the username "nobody" and the password "wrong-password"
 * Example #3: When we log in with the username "editor" and the password "not-the-password"
 * Example #4: When I log in with the user name "editor" and the password "wrong-password"
 * Example #5: And we log in with the user name "nobody" and the password "nothing"
 */
When(/^(I |we )*log in with the user ?name "([^"]*)" and the password "([^"]*)"$/, { timeout: 120000 }, async function (pronounCase, login, password) {
  await submitLogin(this, login, password);
  forgetSession(this);
});

/**
 * Fill in the login form as an account of the users registry and do not send
 * it: a scenario then presses the button itself, or looks at the form.
 *
 * Example #1: When I fill in the login form as "administrator"
 * Example #2: And I fill in the login form as "editor"
 * Example #3: When we fill in the login form as "administrator"
 * Example #4: Given I fill in the login form as "editor"
 * Example #5: And we fill in the login form as "editor"
 */
When(/^(I |we )*fill in the login form as "([^"]+)"$/, { timeout: 60000 }, async function (pronounCase, handle) {
  const user = resolveUser(this, handle);
  if (!(await loginForm(this).count())) await openLoginForm(this);
  await fillLogin(this, user.login, user.password);
});

/**
 * Log out: open the logout page and confirm there (the form of its button),
 * then wait for the page the app sends the browser to.
 *
 * Example #1: When I log out
 * Example #2: And I log out
 * Example #3: When we log out
 * Example #4: Then I log out
 * Example #5: Given I log out
 */
When(/^(I |we )*log out$/, { timeout: 60000 }, async function (pronounCase) {
  await open(this, logoutPath(this));
  const confirm = this.page.locator('form').filter({ visible: true }).locator('button, input[type="submit"]').first();
  if (await confirm.count()) {
    await afterAction(this, () => personClick(this, confirm, 'the button of the logout form'));
  }
  forgetSession(this);
  const text = await sessionText(this);
  const user = this.parameters && this.parameters.users ? Object.values(this.parameters.users).find((u) => u.name && text && text.includes(u.name)) : null;
  if (user) {
    throw failure(this, `Expected to be logged out, but the page still says "${text}".`, `The logout page is worldParameters.session.logoutPath (${logoutPath(this)}): it must end the session (destroySession) and answer with a redirect.`);
  }
});

/**
 * Who is signed in, as the page says it (the part of the page at
 * `worldParameters.session.selector`, #session): an account of the users
 * registry by its handle (its name is on the page), anyone, or no one.
 *
 * Example #1: Then I should be logged in as "administrator"
 * Example #2: Then I should be logged in
 * Example #3: Then I should not be logged in
 * Example #4: And we should be logged in as "editor"
 * Example #5: But I should not be logged in
 */
Then(/^(I |we )*should( not)* be logged in(?: as "([^"]+)")?$/, async function (pronounCase, not, handle) {
  await pageReady(this);
  const users = (this.parameters && this.parameters.users) || {};
  const names = Object.values(users).map((u) => u.name).filter(Boolean);
  const read = () => sessionText(this);
  const signedIn = (t) => !!t && names.some((n) => t.includes(n));
  if (not) {
    const text = await eventually(this, read, (t) => !signedIn(t), 1000);
    if (signedIn(text)) throw failure(this, `Expected no one to be logged in, but the page says "${text}".`, 'Log out first: "When I log out".');
    return;
  }
  const want = handle ? resolveUser(this, handle).name : null;
  const text = await eventually(this, read, (t) => (want ? !!t && t.includes(want) : signedIn(t)));
  if (text === null) {
    throw failure(this, `Expected the page to say who is logged in, but it has no "${sessionSelector(this)}" part (${this.page.url()}).`, 'Set worldParameters.session.selector in cucumber.js to the part of the page that names the account signed in.');
  }
  if (want ? !text.includes(want) : !signedIn(text)) {
    throw failure(this, `Expected to be logged in${handle ? ` as "${handle}" (${want})` : ''}, but the page says "${text}".`, 'The name of each account is worldParameters.users.<handle>.name in cucumber.js, as the app shows it.');
  }
});

/**
 * The login form is on the page: a visible form with a password field.
 *
 * Example #1: Then I should see the login form
 * Example #2: And I should see the login form
 * Example #3: Then we should see the login form
 * Example #4: But I should see the login form
 * Example #5: Then I should not see the login form
 */
Then(/^(I |we )*should( not)* see the login form$/, async function (pronounCase, not) {
  await pageReady(this);
  const read = () => loginForm(this).count();
  const count = await eventually(this, read, (c) => (not ? c === 0 : c > 0), not ? 300 : budget(this));
  if (!not && !count) throw failure(this, `Expected the login form, but ${this.page.url()} has none.`, LOGIN_HINT);
  if (not && count) throw failure(this, `Expected no login form, but ${this.page.url()} shows one.`, 'A page that asks for a login shows its form to a visitor only.');
});

/**
 * The login form sends a person back to an address after the login: the
 * address it was opened for (its redirectTo field or parameter).
 *
 * Example #1: Then the login form should send me back to "/contacts/ivy-example/edit"
 * Example #2: And the login form should send me back to "/"
 * Example #3: Then the login form should send us back to "/contacts/ivy-example/edit"
 * Example #4: But the login form should send me back to "/"
 * Example #5: And the login form should send us back to "/about"
 */
Then(/^the login form should send (?:me|us) back to "([^"]+)"$/, async function (expected) {
  await pageReady(this);
  if (currentPath(this) !== pathOf(loginPath(this))) {
    throw failure(this, `Expected the login page, but the browser shows ${this.page.url()}.`, LOGIN_HINT);
  }
  const back = await this.page.evaluate(() => {
    const field = document.querySelector('form input[name="redirectTo"], form input[name="redirect_to"], form input[name="returnTo"]');
    if (field) return field.value;
    const params = new URLSearchParams(location.search);
    return params.get('redirectTo') || params.get('returnTo') || '';
  }).catch(() => '');
  if (clean(back) !== clean(expected)) {
    throw failure(this, `Expected the login form to send back to "${expected}", but it sends back to "${back || '(nowhere: the front page)'}".`, 'A page that needs a login sends a visitor to the login page with the address to come back to (redirectTo); the form keeps it in a hidden field.');
  }
});
