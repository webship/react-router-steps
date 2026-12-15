'use strict';

// Helpers of the step definitions of this pack: apps built with the framework
// mode of the router (server rendering, loaders, actions, fetchers).
//
// Every wait reads the app's own signals, never the clock:
//
// - The router of the page (window.__reactRouterDataRouter, which the
//   framework puts on every page it hydrates) says what it is doing:
//   `state.initialized`, `state.navigation.state` (idle, loading, submitting),
//   `state.revalidation` (idle, loading) and the state of each fetcher (a form
//   sent without leaving the page).
// - The page is hydrated when React has taken over the server's HTML: the
//   <body> carries React's fiber.
// - The router tells its subscribers about a new state before React draws it:
//   after the router is idle, two animation frames pass before the page is
//   read.
// - The requests of the app are recorded by kind: a page's data (`.data`
//   requests, GET), an action (`.data` requests, POST), the route manifest the
//   router discovers routes with (`/__manifest`), and the main documents.

const { gotoUrl, friendly } = require('webship-js/tests/step-definitions/webship');

/**
 * The per-assertion wait budget: `minWaitTime.page` from cucumber.js, at least
 * 10 seconds. Kept below webship-js's 45 second step timeout.
 */
function budget(world) {
  return Math.max((world && world.minWaitTime && world.minWaitTime.page) || 0, 10000);
}

/** White space collapsed and trimmed. */
function clean(text) {
  return String(text === null || text === undefined ? '' : text).replace(/\s+/g, ' ').trim();
}

/** Letter case and white space ignored. */
function same(a, b) {
  return clean(a).toLowerCase() === clean(b).toLowerCase();
}

/** A list for an error message: `"a", "b", "c"` or `(none)`. */
function listed(values) {
  const items = [...new Set((values || []).map(clean).filter(Boolean))];
  return items.length ? items.map((item) => `"${item}"`).join(', ') : '(none)';
}

/** The app's root without a trailing slash. */
function siteRoot(world) {
  return String(world.launchUrl || (world.parameters && world.parameters.launchUrl) || '').replace(/\/+$/, '');
}

/** Join the app's root and a path with exactly one slash. Absolute URLs pass through. */
function siteUrl(world, url) {
  if (!url) return siteRoot(world) + '/';
  if (/^https?:\/\//i.test(url)) return url;
  return siteRoot(world) + '/' + String(url).replace(/^\/+/, '');
}

/** The path of an address, without the query, the fragment and a trailing slash. */
function pathOf(url) {
  try {
    return new URL(url, 'https://x.invalid').pathname.replace(/\/+$/, '') || '/';
  } catch {
    return String(url || '');
  }
}

/** The path of the page the browser shows. */
function currentPath(world) {
  return pathOf(world.page.url());
}

/** An address without the app's origin, shortened for a message. */
function shortUrl(url) {
  return String(url || '').replace(/^https?:\/\/[^/]+/, '').slice(0, 90);
}

/** A failure with what was expected, what was found and where to look. */
function failure(world, message, hint) {
  const url = world && world.page ? world.page.url() : '';
  if (/^chrome-error:/.test(url)) {
    return friendly({ message: `${message} But the browser shows its own error page (${url}): the request was cut before the app answered.`, hint: 'Nothing is wrong with the scenario: the browser cuts every request in flight when the network of the machine changes (a container starting or stopping on it). Run it again.' });
  }
  return friendly({ message, hint });
}

// ---------------------------------------------------------------------------
// The requests of the app, by kind
// ---------------------------------------------------------------------------

/**
 * The kind of a request the page sends in the background: 'data' (a page's
 * data, GET of a `.data` address), 'action' (a form sent to an action, POST of
 * a `.data` address), 'manifest' (the router discovering routes), or null.
 */
function kindOf(request) {
  const type = request.resourceType();
  if (type !== 'fetch' && type !== 'xhr') return null;
  let path = '';
  try { path = new URL(request.url()).pathname; } catch { return null; }
  if (/\/__manifest$/.test(path)) return 'manifest';
  if (/\.data$/.test(path)) return request.method() === 'GET' ? 'data' : 'action';
  return null;
}

const TRACKED = new WeakMap();

/**
 * The requests of a page, kept from the moment it opens (onNewPage attaches
 * the recorder): the answers of the app (newest last), the main documents and
 * the requests the browser cut.
 */
function requests(page) {
  let state = TRACKED.get(page);
  if (!state) {
    state = { started: { data: 0, action: 0, manifest: 0 }, answers: [], documents: [] };
    TRACKED.set(page, state);
    page.on('request', (request) => {
      const kind = kindOf(request);
      if (kind) state.started[kind] += 1;
      if (request.resourceType() === 'document' && request.frame() === page.mainFrame()) {
        state.documents.push({ url: request.url(), status: 0, method: request.method(), at: Date.now(), headers: {} });
        if (state.documents.length > 20) state.documents.shift();
      }
    });
    page.on('response', (response) => {
      const request = response.request();
      if (request.resourceType() === 'document' && request.frame() === page.mainFrame()) {
        const doc = [...state.documents].reverse().find((d) => d.url === request.url() && !d.status);
        if (doc) {
          doc.status = response.status();
          doc.headers = response.headers();
        }
        return;
      }
      const kind = kindOf(request);
      if (!kind || kind === 'manifest') return;
      state.answers.push({ url: response.url(), kind, method: request.method(), status: response.status(), at: Date.now() });
      if (state.answers.length > 100) state.answers.shift();
    });
  }
  return state;
}

/** The last main document the page loaded (with its status and headers), or null. */
function lastDocument(page) {
  const docs = requests(page).documents.filter((d) => d.status);
  return docs.length ? docs[docs.length - 1] : null;
}

// ---------------------------------------------------------------------------
// The console of the page
// ---------------------------------------------------------------------------

const CONSOLES = new WeakMap();

/**
 * The errors of the page's console and its uncaught errors, kept from the
 * moment it opens. Cleared when the main document changes.
 */
function consoleOf(page) {
  let list = CONSOLES.get(page);
  if (!list) {
    list = [];
    CONSOLES.set(page, list);
    const keep = (entry) => {
      list.push(entry);
      if (list.length > 300) list.shift();
    };
    page.on('console', (message) => {
      const type = message.type();
      if (type === 'error' || type === 'warning') keep({ type, text: message.text() });
    });
    page.on('pageerror', (error) => keep({ type: 'pageerror', text: String((error && error.message) || error) }));
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) list.splice(0, list.length);
    });
  }
  return list;
}

/**
 * The hydration errors of the console: React's own words in development
 * ("Hydration failed", "did not match") and its error codes in production
 * (#418, #423, #425: the server's HTML and the first render in the browser
 * differ).
 */
function hydrationErrors(page) {
  return consoleOf(page)
    .filter((entry) => entry.type !== 'warning')
    .map((entry) => entry.text)
    .filter((text) => /hydrat|did not match|didn't match|Minified React error #(418|423|425)\b/i.test(text));
}

// ---------------------------------------------------------------------------
// The script every document of the run carries
// ---------------------------------------------------------------------------

/**
 * Put into every document before the app's own scripts (addInitScript): an
 * identity of the document (a full page load gives a new one, a client-side
 * navigation keeps it), and the changes of the address bar the router makes
 * (pushState, replaceState) or the browser makes (popstate).
 */
function documentScript() {
  if (window.__webshipRouter) return;
  const state = { document: Math.random().toString(36).slice(2) + Date.now().toString(36), commits: [] };
  Object.defineProperty(window, '__webshipRouter', { value: state, enumerable: false });
  const remember = (how, url) => {
    try {
      state.commits.push({ how, url: new URL(url === undefined || url === null ? location.href : String(url), location.href).href });
      if (state.commits.length > 100) state.commits.shift();
    } catch (e) { /* an address the page cannot read is not a commit */ }
  };
  for (const name of ['pushState', 'replaceState']) {
    const original = history[name];
    history[name] = function (data, unused, url) {
      const result = original.apply(this, arguments);
      remember(name, url);
      return result;
    };
  }
  window.addEventListener('popstate', () => remember('popstate', location.href));
}

/** The identity of the document the page shows (see documentScript). */
async function documentId(world) {
  return world.page.evaluate(() => (window.__webshipRouter ? window.__webshipRouter.document : '')).catch(() => '');
}

/** The changes of the address bar in this document, oldest first. */
async function addressCommits(world) {
  return world.page.evaluate(() => (window.__webshipRouter ? window.__webshipRouter.commits.slice() : [])).catch(() => []);
}

// ---------------------------------------------------------------------------
// The app's own signals
// ---------------------------------------------------------------------------

/**
 * What the page says about the app: whether the framework runs it (`app`),
 * the major release (`version`), whether it is rendered on the server (`ssr`),
 * whether the development server serves it (`development`), and the router's
 * state.
 */
async function appInfo(world) {
  return world.page.evaluate(() => {
    const context = window.__reactRouterContext;
    const router = window.__reactRouterDataRouter;
    const development = !!document.querySelector('script[type="module"][src*="/@vite/client"], script[src*="/@vite/client"]')
      || !!(window.__reactRouterManifest && window.__reactRouterManifest.hmr)
      || typeof window.__vite_plugin_react_preamble_installed__ !== 'undefined';
    const s = router && router.state;
    return {
      app: !!context,
      version: String(window.__reactRouterVersion || ''),
      ssr: !!(context && context.ssr),
      spa: !!(context && context.isSpaMode),
      development,
      hasRouter: !!router,
      navigation: s ? s.navigation.state : '',
      revalidation: s ? s.revalidation : '',
      errors: s && s.errors ? Object.keys(s.errors) : [],
      errorStatus: s && s.errors ? Object.values(s.errors).map((e) => (e && typeof e.status === 'number' ? e.status : 0)) : [],
    };
  }).catch(() => ({ app: false, version: '', ssr: false, spa: false, development: false, hasRouter: false, navigation: '', revalidation: '', errors: [], errorStatus: [] }));
}

/**
 * What the page still has to do, as the page says it: '' when it is ready.
 */
async function pendingWork(world) {
  try {
    return await world.page.evaluate(() => {
      const out = [];
      if (document.readyState === 'loading') out.push('the document is still loading');
      if (!window.__reactRouterContext) return out.join('; ');
      const router = window.__reactRouterDataRouter;
      if (!router) {
        out.push('the app has not started yet (no router on the page)');
        return out.join('; ');
      }
      const s = router.state;
      if (!s.initialized) out.push('the router is still loading the first page\'s data');
      if (s.navigation.state !== 'idle') out.push(`a navigation is ${s.navigation.state} (${s.navigation.location ? s.navigation.location.pathname : ''})`);
      if (s.revalidation !== 'idle') out.push('the page\'s data is being loaded again');
      let busy = 0;
      for (const f of s.fetchers.values()) if (f.state !== 'idle') busy += 1;
      if (busy) out.push(`${busy} form(s) sent in the background still waiting for the server`);
      const owned = (node) => !!node && Object.keys(node).some((k) => k.startsWith('__reactFiber$'));
      if (!owned(document.body)) out.push('the page is not hydrated yet');
      return out.join('; ');
    });
  } catch (err) {
    return /Execution context was destroyed|navigation|Target closed|has been closed/i.test(String(err && err.message)) ? 'a new page is loading' : '';
  }
}

/** Two animation frames: React draws what the router said before them. */
async function frames(world) {
  await world.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))).catch(() => {});
}

/**
 * Wait until the page is ready: loaded, hydrated, the router idle and no form
 * of the page waiting for the server, then two frames for React to draw it.
 * Returns '' when it is, else what it was still doing when the time ran out;
 * `strict` makes that a failure.
 */
async function pageReady(world, { timeout, strict = false } = {}) {
  const limit = timeout || budget(world) * 2;
  const deadline = Date.now() + limit;
  requests(world.page);
  let busy = '';
  for (;;) {
    busy = await pendingWork(world);
    if (!busy) {
      await frames(world);
      busy = await pendingWork(world);
      if (!busy) return '';
    }
    if (Date.now() > deadline) break;
    await world.page.waitForFunction(() => {
      const r = window.__reactRouterDataRouter;
      if (!r) return document.readyState !== 'loading';
      const s = r.state;
      if (!s.initialized || s.navigation.state !== 'idle' || s.revalidation !== 'idle') return false;
      for (const f of s.fetchers.values()) if (f.state !== 'idle') return false;
      return Object.keys(document.body).some((k) => k.startsWith('__reactFiber$'));
    }, null, { timeout: Math.max(100, deadline - Date.now()), polling: 'raf' }).catch(() => {});
  }
  if (strict) {
    throw failure(world, `The page did not get ready within ${limit} ms (${world.page.url()}): ${busy}.`, 'The page is ready when it is loaded and hydrated, its router is idle and no form waits for the server. A request that never ends is a fault of the app: check its server and the browser console.');
  }
  return busy;
}

/**
 * Run an action that may make the app work (a click, a key, a form), and wait
 * for that work to finish: the router leaves "idle" at once for a navigation
 * or a form (it does so in the same task as the click), so the page is read
 * right after the action and then waited on until it is ready.
 */
async function afterAction(world, fn) {
  const result = await fn();
  await world.page.waitForLoadState('domcontentloaded', { timeout: budget(world) }).catch(() => {});
  await pageReady(world);
  return result;
}

/** Open an address of the app and wait for the page to be ready. */
async function open(world, url) {
  requests(world.page);
  await gotoUrl(world.page, siteUrl(world, url));
  await world.page.waitForLoadState('load', { timeout: budget(world) }).catch(() => {});
  await pageReady(world);
}

// ---------------------------------------------------------------------------
// Elements: hydrated, clicked the way a person does
// ---------------------------------------------------------------------------

/** Is the element in the hands of the app yet: does it carry React's properties? */
async function elementHydrated(locator) {
  return locator.evaluate((el) => {
    const owned = (node) => !!node && Object.keys(node).some((k) => k.startsWith('__reactProps$') || k.startsWith('__reactFiber$'));
    if (owned(el)) return true;
    return !window.__reactRouterContext;
  }).catch(() => false);
}

/** Wait until the element is visible and hydrated; fail with which it is not. */
async function waitHydrated(world, locator, label) {
  const deadline = Date.now() + budget(world);
  try {
    await locator.waitFor({ state: 'visible', timeout: budget(world) });
  } catch {
    throw failure(world, `Expected to see ${label}, but it did not appear within ${budget(world)} ms (${world.page.url()}).`, 'Check its words on the page: a link, a button and a field are found by the name a person reads (their text, label or accessible name).');
  }
  while (!(await elementHydrated(locator))) {
    if (Date.now() > deadline) {
      throw failure(world, `${label[0].toUpperCase()}${label.slice(1)} is on the page but the app has not taken it over within ${budget(world)} ms: a click now would do what plain HTML does, not what the app does.`, 'The page has not finished hydrating: look for an error in the browser console, or a script that did not load.');
    }
    await world.page.waitForFunction(() => Object.keys(document.body).some((k) => k.startsWith('__reactFiber$')), null, { timeout: 500, polling: 'raf' }).catch(() => {});
  }
}

/** Click an element the way a person does: in view, hydrated, then clicked. */
async function personClick(world, locator, label) {
  await waitHydrated(world, locator, label);
  await locator.click({ timeout: budget(world) });
}

/** The first locator of a list that has a match, else the last one. */
async function firstPresent(locators) {
  for (const locator of locators) {
    if ((await locator.count().catch(() => 0)) > 0) return locator.first();
  }
  return locators[locators.length - 1].first();
}

/** A link by its name: exactly, then containing the words; visible ones only. */
async function linkByName(world, name) {
  return firstPresent([
    world.page.getByRole('link', { name, exact: true }).filter({ visible: true }),
    world.page.getByRole('link', { name }).filter({ visible: true }),
  ]);
}

/** A button by its name: exactly, then containing the words; visible ones only. */
async function buttonByName(world, name) {
  return firstPresent([
    world.page.getByRole('button', { name, exact: true }).filter({ visible: true }),
    world.page.getByRole('button', { name }).filter({ visible: true }),
    world.page.locator('input[type="submit"], input[type="button"]').filter({ visible: true }).and(world.page.locator(`[value="${String(name).replace(/"/g, '\\"')}"]`)),
  ]);
}

/** The names of the visible links or buttons of the page, for a failure message. */
async function visibleNames(world, role) {
  return world.page.evaluate((role) => {
    const selector = role === 'link' ? 'a[href]' : 'button, input[type="submit"], input[type="button"]';
    return [...document.querySelectorAll(selector)]
      .filter((el) => el.offsetWidth || el.offsetHeight)
      .map((el) => (el.getAttribute('aria-label') || el.textContent || el.value || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 20);
  }, role).catch(() => []);
}

/** A form field by its label (or placeholder, or name); visible ones only. */
async function fieldByLabel(world, label) {
  return firstPresent([
    world.page.getByLabel(label, { exact: true }).filter({ visible: true }),
    world.page.getByLabel(label).filter({ visible: true }),
    world.page.getByPlaceholder(label, { exact: true }).filter({ visible: true }),
    world.page.locator(`[name="${String(label).replace(/"/g, '\\"')}"]`).filter({ visible: true }),
  ]);
}

// ---------------------------------------------------------------------------
// Answers held back
// ---------------------------------------------------------------------------

/**
 * Hold back the app's answers: every request for a page's data or to an
 * action is held until releaseAnswers. Other requests go through.
 */
async function holdAnswers(world) {
  if (world.__heldAnswers) return world.__heldAnswers;
  const held = { urls: [], open: null, handler: null };
  const gate = new Promise((resolve) => { held.open = resolve; });
  held.handler = async (route) => {
    const kind = kindOf(route.request());
    if (kind !== 'data' && kind !== 'action') return route.fallback();
    held.urls.push(route.request().url());
    await gate;
    return route.continue().catch(() => {});
  };
  await world.page.route('**/*', held.handler);
  world.__heldAnswers = held;
  return held;
}

/** Let the answers held back go, and stop holding. */
async function releaseAnswers(world) {
  const held = world.__heldAnswers;
  if (!held) return null;
  world.__heldAnswers = null;
  held.open();
  await world.page.unroute('**/*', held.handler).catch(() => {});
  return held;
}

// ---------------------------------------------------------------------------
// Accounts and the session
// ---------------------------------------------------------------------------

/**
 * An account of the users registry in cucumber.js (`worldParameters.users`),
 * by the handle a scenario names it with.
 *
 * @returns {{handle: string, login: string, password: string, name: (string|undefined)}}
 */
function resolveUser(world, handle) {
  const users = (world.parameters && world.parameters.users) || {};
  const entry = users[handle];
  if (!entry) {
    throw friendly({
      message: `The user "${handle}" is not in the users registry. Known users: ${Object.keys(users).join(', ') || '(none)'}.`,
      hint: `Add it to worldParameters.users in cucumber.js: users: { ${handle}: { username: '${handle}', password: process.env.${String(handle).toUpperCase()}_PASSWORD, name: 'Name' } }. The account itself is created once by the build of the app, never by a feature.`,
    });
  }
  const login = entry.username || entry.email;
  if (!login || !entry.password) {
    throw friendly({
      message: `The user "${handle}" has no ${login ? 'password' : 'user name'} in the users registry.`,
      hint: `Set worldParameters.users.${handle}.username and .password in cucumber.js.`,
    });
  }
  return { handle, login, password: entry.password, name: entry.name };
}

/** A setting of the session (`worldParameters.session` in cucumber.js). */
function sessionSetting(world, key, fallback) {
  const session = (world.parameters && world.parameters.session) || {};
  return session[key] || fallback;
}

/** The login page (/login). */
function loginPath(world) {
  return '/' + String(sessionSetting(world, 'loginPath', '/login')).replace(/^\/+/, '');
}

/** The logout page (/logout). */
function logoutPath(world) {
  return '/' + String(sessionSetting(world, 'logoutPath', '/logout')).replace(/^\/+/, '');
}

/** The part of the page that says who is signed in (#session). */
function sessionSelector(world) {
  return sessionSetting(world, 'selector', '#session');
}

/** The login form: the visible form with a password field. */
function loginForm(world) {
  return world.page.locator('form:has(input[type="password"])').filter({ visible: true }).first();
}

const LOGIN_HINT = 'The login form is the visible form with a password field at worldParameters.session.loginPath (/login). Check launchUrl in cucumber.js, and that the build of the app created the account.';

/**
 * The messages of a form or of the page: alerts, status messages and live
 * regions.
 */
async function pageMessages(world, scope) {
  const root = scope || world.page.locator('body');
  return root.evaluate((el) => [...el.querySelectorAll('[aria-live], [role="alert"], [role="status"]')]
    .map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)).catch(() => []);
}

/**
 * Who the page says is signed in: the text of the part that says it
 * (worldParameters.session.selector, #session), read on the page the browser
 * shows, or on the front page when it has no such part.
 */
async function sessionText(world) {
  const selector = sessionSelector(world);
  const read = (page) => page.locator(selector).first().textContent({ timeout: 1000 }).then(clean).catch(() => null);
  const text = await read(world.page);
  if (text !== null) return text;
  // The page the browser shows has no such part (a login page): the front page is read in a page of
  // its own, with the same cookies, and the scenario's page stays where it is.
  const page = await world.page.context().newPage();
  try {
    await gotoUrl(page, siteUrl(world, '/'));
    await page.waitForFunction(() => {
      const r = window.__reactRouterDataRouter;
      return !!r && r.state.navigation.state === 'idle' && Object.keys(document.body).some((k) => k.startsWith('__reactFiber$'));
    }, null, { timeout: budget(world) }).catch(() => {});
    return await read(page);
  } finally {
    await page.close().catch(() => {});
  }
}

// The sessions of the accounts that logged in during this run, by app and
// handle: the cookies of the browser after a login through the form. A
// scenario that logs in as an account that already has a session takes it
// over instead of filling in the login form again
// (`worldParameters.reuseSessions: false` turns it off).
const SESSIONS = new Map();

function sessionKey(world, login) {
  return `${siteRoot(world)}|${String(login).toLowerCase()}`;
}

function reuseSessions(world) {
  return !(world.parameters && world.parameters.reuseSessions === false);
}

/** Open the login page as a new visitor (the cookies of the browser cleared first). */
async function openLoginForm(world) {
  await world.page.goto('about:blank').catch(() => {});
  await world.page.context().clearCookies();
  world.__sessionKey = null;
  await open(world, loginPath(world));
  try {
    await loginForm(world).waitFor({ state: 'visible', timeout: budget(world) });
  } catch {
    throw failure(world, `The login form did not appear at ${siteUrl(world, loginPath(world))} (${world.page.url()}).`, LOGIN_HINT);
  }
}

/** Fill in the login form that is on the page. */
async function fillLogin(world, login, password) {
  const form = loginForm(world);
  const field = form.locator('input[name="username"], input[autocomplete="username"], input[type="email"], input[name="email"], input[type="text"]').first();
  await waitHydrated(world, field, 'the user name field of the login form');
  await field.fill(login);
  await form.locator('input[type="password"]').first().fill(password);
}

/**
 * Fill in and send the login form, and read its outcome: '' when the app took
 * the browser away from the login page, else the messages of the login page.
 */
async function submitLogin(world, login, password) {
  await openLoginForm(world);
  await fillLogin(world, login, password);
  const submit = loginForm(world).locator('button[type="submit"], input[type="submit"], button:not([type])').first();
  await afterAction(world, () => personClick(world, submit, 'the button of the login form'));
  if (currentPath(world) !== pathOf(loginPath(world))) return '';
  const messages = await pageMessages(world);
  return messages.join(' ') || `the login page came back with no message (${world.page.url()})`;
}

/**
 * Log in as an account of the users registry, by its handle: take over its
 * session when it has one from earlier in the run, else log in through the
 * form and keep the session for the next scenario. The browser ends on the
 * page the app shows after a login.
 */
async function logInAs(world, handle) {
  const user = resolveUser(world, handle);
  const key = sessionKey(world, user.login);
  const saved = SESSIONS.get(key);
  if (saved && reuseSessions(world)) {
    await world.page.goto('about:blank').catch(() => {});
    await world.page.context().clearCookies();
    await world.page.context().addCookies(saved.cookies);
    await open(world, '/');
    const text = await sessionText(world);
    if (text && user.name && text.toLowerCase().includes(String(user.name).toLowerCase())) {
      world.__sessionKey = key;
      world.__signedInAs = handle;
      return user;
    }
    SESSIONS.delete(key);
  }
  const error = await submitLogin(world, user.login, user.password);
  if (error) {
    throw friendly({
      message: `Could not log in as "${handle}" (${user.login}): ${error}`,
      hint: 'Check the user name and the password of the account in worldParameters.users, and that the build of the app created the account.',
    });
  }
  if (reuseSessions(world)) {
    SESSIONS.set(key, { cookies: await world.page.context().cookies() });
    world.__sessionKey = key;
  }
  world.__signedInAs = handle;
  return user;
}

/** Forget the session of the browser in the session cache (a logout). */
function forgetSession(world) {
  if (world.__sessionKey) SESSIONS.delete(world.__sessionKey);
  world.__sessionKey = null;
  world.__signedInAs = null;
}

/**
 * Read something until it passes a check, as long as the budget lasts; the
 * last reading is returned either way. The page is re-read after each
 * animation frame pair, not on a clock.
 */
async function eventually(world, read, check, timeout) {
  const deadline = Date.now() + (timeout || budget(world));
  let value = await read();
  while (!check(value) && Date.now() < deadline) {
    await frames(world);
    await world.page.waitForTimeout(50);
    value = await read();
  }
  return value;
}

module.exports = {
  budget,
  clean,
  same,
  listed,
  siteRoot,
  siteUrl,
  pathOf,
  currentPath,
  shortUrl,
  failure,
  kindOf,
  requests,
  lastDocument,
  consoleOf,
  hydrationErrors,
  documentScript,
  documentId,
  addressCommits,
  appInfo,
  pendingWork,
  frames,
  pageReady,
  afterAction,
  open,
  elementHydrated,
  waitHydrated,
  personClick,
  firstPresent,
  linkByName,
  buttonByName,
  visibleNames,
  fieldByLabel,
  holdAnswers,
  releaseAnswers,
  resolveUser,
  loginPath,
  logoutPath,
  sessionSelector,
  loginForm,
  LOGIN_HINT,
  pageMessages,
  sessionText,
  openLoginForm,
  fillLogin,
  submitLogin,
  logInAs,
  forgetSession,
  eventually,
};
