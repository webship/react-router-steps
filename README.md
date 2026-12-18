<p align="center"><img src="https://raw.githubusercontent.com/webship/react-router-steps/2.0.x/assets/logo.svg" alt="React Router logo" width="160"></p>

# react-router-steps

[![Test](https://github.com/webship/react-router-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/react-router-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/react-router-steps) · [GitHub](https://github.com/webship/react-router-steps) · [Issues](https://github.com/webship/react-router-steps/issues) · [Changelog](https://github.com/webship/react-router-steps/blob/2.0.x/CHANGELOG.md) · [Docs](https://webship.co/docs/webship-js/2.0.x/react-router-step-definitions) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing apps built with the framework mode of React Router (the successor of Remix)
with [webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. A framework ships no fixed screens, so the pack covers what every app of it shares, on the current
release line (8.x) and the earlier line still maintained (7.x):

- **the page**: ready (loaded, hydrated, its router idle), hydrated, free of hydration errors, rendered on the server
  or only in the browser, pre-rendered at build time, served as a production build or by the development server, and
  the release line it runs;
- **navigation**: a link followed and a page left on the client, without a full page reload; the link of the current
  page; a link whose page is still loading, and the loading state of a part of the page, with the server's answers
  held back for a moment; how the address bar changed (a new history entry, or the last one replaced);
- **forms and actions**: a form sent and its answer waited for (a redirect, a page drawn again), a form sent in the
  background without leaving the page and its optimistic change, a form sent without a full page reload, a form not
  sent (a confirmation dismissed), the status the server refused a form with, the error the action's checks wrote
  beside a field, a search box that sends its form as a person types, and the one-time message of the next page;
- **the error pages**: a 404 (no route, or a record a loader did not find), an error page with its status and its
  words, the route whose error boundary caught it, and the details of an error, shown by the development server and
  never in production;
- **the session**: an account of the users registry by its handle, the login form, a wrong password refused, logging
  out, who is signed in, and the address the login form sends a person back to.

The rest is webship-js's own: opening a page (`I go to "/about"`), a text on the page (`I should see "..."`), a field
(`I fill in "Twitter" with "@ivy"`), the address (`current url should have the "q" parameter with the "ivy" value`),
a confirmation dialog (`I will accept the next dialog`) and the status of a page (`the response status code should be
404`). The features of this repository use them.

Every step waits on the app itself, never on the clock: the router the framework puts on every page it hydrates says
whether a navigation is loading or submitting, whether the page's data is loading again and whether a form sent in the
background waits for its answer; the page is hydrated when React has taken the server's HTML over. No step phrase
names the platform.

CI builds the app of the official address book tutorial in a [DDEV](https://ddev.com) project on the runner, on 8.x
and 7.x, on Node.js 24 and 26, runs the whole suite against it twice on every push and pull request, checks after each
run that the app holds what it held before, and runs the assertions that must fail; it also runs the app of the
default template and the development server. See [The test app](#the-test-app) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Many scenarios start by logging in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I am a logged in user with the "editor" user` | Logs in as an account of the users registry, by its handle. The first time in a run through the login form, then its session is taken over |
| `When I log in as "editor" with the login form` | Logs in through the login form as a person does; fails when the app refuses the login |
| `When I log in with the username "editor" and the password "wrong-password"` | The login form, as typed: for scenarios about a refused login |
| `When I fill in the login form as "editor"` | Fills in the form and does not send it |
| `When I log out` | Opens the logout page and confirms there |
| `Then I should be logged in as "editor"` / `Then I should be logged in` / `should not be` | Who the page says is signed in (`worldParameters.session.selector`) |
| `Then I should see the login form` / `should not see` | A visible form with a password field |
| `Then the login form should send me back to "/contacts/ivy-example/edit"` | The address the login form returns to after the login |

```gherkin
Scenario: A page that needs an account sends a visitor to the login form and back
  Given I am an anonymous user
  And I am on "/contacts/ivy-example/edit"
  Then I should see the login form
  And the login form should send me back to "/contacts/ivy-example/edit"
  When I fill in the login form as "editor"
  And I send the form with "Log in"
  Then the path should be "/contacts/ivy-example/edit"
  And I should be logged in as "editor"
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, python3, and Node.js 24 or later with npm. The app and
its Node.js run in DDEV's containers.

**1. The app.** Either way makes the same app: the address book of the official tutorial, finished, with a login and
two accounts with the password `dD.123123ddd` (see [The test app](#the-test-app)).

The pack's own build script (the one CI runs) makes it in a DDEV project; `RR_VERSION=7.18.7` builds it on the 7.x
line:

```bash
git clone https://github.com/webship/react-router-steps.git
SITE_DIR="$PWD/react-router-site" react-router-steps/.github/scripts/build-ddev-site.sh
```

The app answers at `https://reactroutersteps.ddev.site`. Its accounts: `administrator` (name "Administrator") and
`editor` (name "Editor"); the app has no roles, so both have the same rights.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its React Router
plugin builds the same app in a sites folder and wires this pack into the testing setup of the app:

```bash
bash core/scripts/plugins.sh --require react-router --with-needs
bash core/scripts/plugins.sh --activate react-router --with-needs
bash core/scripts/plugins.sh --install react-router
bash dev/cmd-react-router-project.sh rrsite --install --add-users
bash dev/cmd-tools-testing.sh rrsite --run
```

That app answers at `https://rrsite.ddev.site`. `--add-users` writes the two accounts of the Workspace
(`administrator` and `editor`, with the Workspace's shared password; the build prints it), `--version 7.18.7` builds
the 7.x line, and `--example default` the app of the default template instead. A new workspace has the `dev/` sites
folder; `test/` comes with its own plugin.

**2. A test project.**

```bash
mkdir app-tests && cd app-tests
npm init -y
npm install --save-dev webship-js @webship-js/react-router-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/react-router-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://reactroutersteps.ddev.site',
  // The login and logout pages, and the part of the app's pages that names the account signed in.
  session: { loginPath: '/login', logoutPath: '/logout', selector: '#session' },
  users: {
    // The accounts of the test app (step 1), by handle: `name` is the name the app shows.
    administrator: { username: 'administrator', password: 'dD.123123ddd', name: 'Administrator' },
    editor: { username: 'editor', password: 'dD.123123ddd', name: 'Editor' },
  },
  // An error page (404, 500) makes the browser log "Failed to load resource": the scenarios that open one carry
  // @js-off. It logs the same for a form the server refuses with a 400 (the errors of the form's checks), which is
  // not a fault of the app: that line is ignored.
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of 400', beforeScenario: false, afterScenario: true },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/react-router-steps/tests/features/`; each carries the tag of the app it runs on,
`@address-book`) into `tests/features/`, or write one:

```gherkin
Feature: The contacts
  Scenario: A contact opens on the client, and its link is marked
    Given I am on homepage
    When I click the link "Ivy Example" without a full page reload
    Then the path should be "/contacts/ivy-example"
    And the link "Ivy Example" should be marked as the current page
```

**5. Run.** Set `LAUNCH_URL` to the app's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://reactroutersteps.ddev.site npx cucumber-js
LAUNCH_URL=https://rrsite.ddev.site npx cucumber-js            # the Workspace's app
npx cucumber-js tests/features/navigation.feature               # one feature
CUCUMBER_TAGS=@critical npx cucumber-js                         # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/react-router-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the [`@webship.co/workspace-react-router`](https://webship.co/docs/webship-workspace/1.0.x/plugins/react-router) plugin builds a site and wires this pack into its tests: see [its Install section](https://github.com/webship/workspace-react-router#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### The page

| Step | What it does |
| --- | --- |
| `When I wait for the page to be ready` | Loaded, hydrated, the router idle and no form waiting for the server; fails with what the page was still doing |
| `Then I should see a hydrated page` / `should not see` | React has taken the server's HTML over (its fiber is on the `<body>`) |
| `Then there should be no hydration errors` | No hydration error in the browser console |
| `Then the site should be served as a production build` / `by the development server` | The development server's live-reload client is on the page, or not |
| `Then the page should run on the release "8"` | The major release the page says it runs |
| `Then the page should be rendered on the server` / `only in the browser` | Server rendering on, or a single-page app |
| `Then the page should be prerendered` / `should not be` | The server sent a file of the build (pre-rendered at build time), or rendered the page for the request |

### Navigation

| Step | What it does |
| --- | --- |
| `When I click the link "About" without a full page reload` | Follows a link and checks the document stayed: only the page's data was loaded |
| `When I go back without a full page reload` | Back one page, on the client |
| `Then the link "Ivy Example" should be marked as the current page` / `should not be` | `aria-current="page"`, which the router's navigation links set |
| `Given the server's answers are held back` / `When the server's answers come through` | Holds back the answers of a page's data and of forms, so a scenario can look at the page while it waits |
| `When I start to follow the link "Elm Example"` | Clicks a link and does not wait for its page |
| `Then the link "Elm Example" should be pending` / `should not be` | The router is on its way to the link's address |
| `Then the page should be waiting for the server` / `should not be` | A navigation or a form of the page has not had its answer |
| `When I wait for the page to finish loading` | The router idle, no form waiting |
| `Then a part of the page should show its loading state` / `no part` / `the "#detail" part` | An element with `aria-busy="true"` or the class `loading` |
| `Then the last change of the address should add a history entry` / `replace the history entry` | How the router changed the address bar last |

### Forms and actions

| Step | What it does |
| --- | --- |
| `When I send the form with "Save"` | Presses the button and waits for the form's answer (the action, a redirect and its page, or the page's data loaded again) |
| `When I press "Add to favorites" without leaving the page` | A form sent in the background; fails when the browser leaves the page or nothing was sent |
| `When I start to press "Add to favorites"` | Presses and does not wait: for an optimistic change, with the answers held back |
| `When I type "exam" into the field "Search contacts"` | Key by key, as a person types; waits for the last answer |
| `Then the form should have been sent without a full page reload` | The router sent the last form with fetch and drew the answer itself |
| `Then the form should not have been sent` | No request went to the server for the last form (a confirmation dismissed) |
| `Then the server should have refused the form with the status 400` | The status of the last answer of an action |
| `Then the field "Twitter" should show the error "A Twitter handle starts with @."` | The error beside a field (by `aria-describedby`, or the error shown right after the field) |
| `Then I should see the message "Contact saved."` / `should not see` | An alert, a status message or a live region |
| `Then the message "Contact saved." should be shown only once` | Shown now, gone once the page is loaded again |

### The error pages

| Step | What it does |
| --- | --- |
| `Then I should be on a 404 page` | The router's error, or the document's status, is 404 |
| `Then I should be on an error page with the status 500` | An error page with that status |
| `Then the error page should show "Oops!"` | Words of the error page |
| `Then the page should not show the details of the error` / `should show` | A stack trace on the page: only the development server shows one |
| `Then the error should have been caught by the "root" route` | The id of the route whose error boundary caught it |

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes an account.
- **What a scenario adds, it removes**: the features make a contact and delete it, mark a favorite and unmark it, and
  change a contact's notes and write them back. CI checks after each run that the app holds what it held before.
- **An error page logs a browser error** ("Failed to load resource" for a 404 or a 500): the scenarios that open one
  carry `@js-off`. A form refused with a 400 logs the same line, which `cucumber.js` ignores.
- **No step waits on the clock.** To look at a page while it waits for the server, hold the answers back first.

## What the app does that a suite meets

- A link of the router moves to its page on the client: only the page's data comes from the server (an address ending
  in `.data`), the document stays. Before the page is hydrated, a link is a plain link and loads a new document.
- The router discovers the routes of the links on screen as it goes (`/__manifest`).
- A form of the router (`<Form>`) is sent with fetch; its action answers with a redirect, or with data and a status
  (400 for the errors of its checks). After a form the router loads the page's data again.
- A form sent in the background (a fetcher form) keeps the page; an app can show its change before the server answers.
- A search box that sends its form on each key: the first search adds a history entry, the next ones replace it.
- A loader that throws a `Response` with 404 shows the 404 page; any other error a 500. In production the error page
  hides the message and the stack of an error; the development server shows both.
- Behind a proxy that ends TLS (the router of a container project), the app sees `http://` while the browser's
  `Origin` says `https://`, and refuses every form with a 400 as a possible cross-site request. The test app names
  its own address in `allowedActionOrigins` (`react-router.config.ts`).
- A pre-rendered page is served as a file of the build: `/about` is answered with a redirect to `/about/`.

## Test users

| Handle | Username | Name | Used for |
| --- | --- | --- | --- |
| `administrator` | `administrator` | Administrator | making, changing and deleting contacts, the login form |
| `editor` | `editor` | Editor | the session taken over, the wrong password, the return after a login |

## The test app

[`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes it in a DDEV project of type
`generic` (Node.js 24, no database, the web container capped at 1.5 GB), whose web container runs the app's server as
a daemon behind the project's address:

1. the starter of the official address book tutorial, with `create-react-router` at the tag of the release
   (`APP=default`: the default template instead);
2. the tutorial finished, as its pages finish it ([`site/address-book/`](site/address-book)): a sidebar with a search
   box and its spinner, the list of contacts with their links, "New", a contact's page with its favorite (a form sent
   in the background), the edit form with "Save" and "Cancel", the delete with its confirmation, the about page
   pre-rendered, and the root route's error page;
3. from the framework's own guides: a login and a logout with a cookie session (the sessions guide), the checks of the
   edit form and the login form answered with a 400 (the form validation guide), and a one-time message after a
   contact is saved or deleted; a change of a contact asks for an account;
4. one route of the pack's own, `/failing`, whose loader fails, for the 500 page;
5. three contacts of the pack's own beside the tutorial's: "Ivy Example", "Oak Example" (a favorite) and "Elm
   Example" ([`site/test-contacts.ts`](site/test-contacts.ts));
6. the accounts, in `accounts.json` of the app (scrypt hashes, [`site/accounts.cjs`](site/accounts.cjs));
7. the production build (`react-router build`), served by `react-router-serve`; `SERVER_MODE=development` serves the
   development server instead.

The app keeps its contacts in memory, as the tutorial's does: a restart of its server gives back the contacts of the
build. `COUNTS_ONLY=1` prints the contacts the app holds; CI compares them before and after each run.
`ACCOUNTS_ONLY=1` writes the accounts again; `SERVE_ONLY=1` builds and serves the app again.

The tutorial and the guides are MIT-licensed, like the framework; the files of `site/address-book/` follow them.

## The assertions that must fail

[`tests/must-fail/`](tests/must-fail) asserts what the app is not (a page that is not hydrated, the wrong release, a
link that is not pending, the wrong error beside a field, a 404 page taken for a 500 page …). `npm run test:must-fail`
runs them and checks that each one fails at its last step with the message its description announces and a hint, so a
step that would pass anywhere is caught.

## Logo

The logo is the React Router icon of [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), filled with the brand
colour the set lists (`#CA4245`).

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT, see [LICENSE](LICENSE). The pack only tests apps built with the framework: it holds none of its code.
