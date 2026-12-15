import { Form, Link, redirect } from "react-router";
import type { Route } from "./+types/logout";

import { destroySession, getSession } from "../sessions.server";

export function meta() {
  return [{ title: "Log out | React Router Contacts" }];
}

export async function action({ request }: Route.ActionArgs) {
  const session = await getSession(request.headers.get("Cookie"));
  return redirect("/login", {
    headers: { "Set-Cookie": await destroySession(session) },
  });
}

export default function LogoutRoute() {
  return (
    <main id="logout">
      <p>Are you sure you want to log out?</p>
      <Form method="post">
        <button>Logout</button>
      </Form>
      <Link to="/">Never mind</Link>
    </main>
  );
}
