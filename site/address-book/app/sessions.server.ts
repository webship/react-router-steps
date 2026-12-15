// The session of the sessions guide (a cookie session), and the accounts the
// build of the test app writes to accounts.json (scrypt hashes, never a
// password in clear).
import { readFileSync } from "node:fs";
import { scryptSync, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { createCookieSessionStorage, redirect } from "react-router";

type SessionData = { userId: string };
type SessionFlashData = { error: string; globalMessage: string };

const { getSession, commitSession, destroySession } =
  createCookieSessionStorage<SessionData, SessionFlashData>({
    cookie: {
      name: "__session",
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secrets: [process.env.SESSION_SECRET || "webship-test-app"],
      secure: true,
    },
  });

export { getSession, commitSession, destroySession };

type Account = { username: string; name: string; salt: string; hash: string };

function accounts(): Account[] {
  try {
    return JSON.parse(
      readFileSync(path.join(process.cwd(), "accounts.json"), "utf8"),
    );
  } catch {
    return [];
  }
}

export function validateCredentials(username: string, password: string) {
  const account = accounts().find((a) => a.username === username);
  if (!account) return null;
  const hash = scryptSync(password, account.salt, 64);
  const known = Buffer.from(account.hash, "hex");
  return known.length === hash.length && timingSafeEqual(known, hash)
    ? account.username
    : null;
}

export async function currentUser(request: Request) {
  const session = await getSession(request.headers.get("Cookie"));
  const userId = session.get("userId");
  const account = accounts().find((a) => a.username === userId);
  return account ? { username: account.username, name: account.name } : null;
}

// A change needs a signed-in account: anyone else goes to the login page,
// which sends them back here after.
export async function requireUser(request: Request) {
  const user = await currentUser(request);
  if (!user) {
    const url = new URL(request.url);
    const back = request.method === "GET" ? url.pathname : "/";
    throw redirect(`/login?redirectTo=${encodeURIComponent(back)}`);
  }
  return user;
}

// A one-time message for the next page (the guide's flash message).
export async function flash(request: Request, message: string) {
  const session = await getSession(request.headers.get("Cookie"));
  session.flash("globalMessage", message);
  return { "Set-Cookie": await commitSession(session) };
}
