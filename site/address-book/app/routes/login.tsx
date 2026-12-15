import { Form, data, redirect } from "react-router";
import type { Route } from "./+types/login";

import {
  commitSession,
  getSession,
  validateCredentials,
} from "../sessions.server";

// Only a path of this app: never another site.
function backTo(value: FormDataEntryValue | string | null) {
  const path = String(value || "/");
  return path.startsWith("/") && !path.startsWith("//") ? path : "/";
}

export function meta() {
  return [{ title: "Log in | React Router Contacts" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = await getSession(request.headers.get("Cookie"));
  const redirectTo = backTo(new URL(request.url).searchParams.get("redirectTo"));
  if (session.has("userId")) {
    return redirect(redirectTo);
  }
  return data(
    { error: session.get("error"), redirectTo },
    { headers: { "Set-Cookie": await commitSession(session) } },
  );
}

export async function action({ request }: Route.ActionArgs) {
  const session = await getSession(request.headers.get("Cookie"));
  const form = await request.formData();
  const username = String(form.get("username") || "").trim();
  const password = String(form.get("password") || "");
  const redirectTo = backTo(form.get("redirectTo"));

  const errors: Record<string, string> = {};
  if (!username) errors.username = "Enter your username.";
  if (!password) errors.password = "Enter your password.";
  if (Object.keys(errors).length > 0) {
    return data({ errors }, { status: 400 });
  }

  const userId = validateCredentials(username, password);
  if (userId == null) {
    session.flash("error", "Invalid username/password");
    return redirect(`/login?redirectTo=${encodeURIComponent(redirectTo)}`, {
      headers: { "Set-Cookie": await commitSession(session) },
    });
  }

  session.set("userId", userId);
  return redirect(redirectTo, {
    headers: { "Set-Cookie": await commitSession(session) },
  });
}

export default function Login({ loaderData, actionData }: Route.ComponentProps) {
  const { error, redirectTo } = loaderData;
  const errors = actionData?.errors;

  return (
    <main id="login">
      {error ? (
        <div className="error" role="alert">
          {error}
        </div>
      ) : null}
      <Form method="post">
        <div>
          <p>Please sign in</p>
        </div>
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <label>
          Username: <input type="text" name="username" autoComplete="username" />
        </label>
        {errors?.username ? <em className="error">{errors.username}</em> : null}
        <label>
          Password:{" "}
          <input type="password" name="password" autoComplete="current-password" />
        </label>
        {errors?.password ? <em className="error">{errors.password}</em> : null}
        <button type="submit">Log in</button>
      </Form>
    </main>
  );
}
