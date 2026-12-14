import { redirect } from "react-router";
import type { Route } from "./+types/destroy-contact";

import { deleteContact } from "../data";
import { flash, requireUser } from "../sessions.server";

export async function action({ params, request }: Route.ActionArgs) {
  await requireUser(request);
  await deleteContact(params.contactId);
  return redirect("/", { headers: await flash(request, "Contact deleted.") });
}
