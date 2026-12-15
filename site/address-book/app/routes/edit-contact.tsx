import { Form, data, redirect, useNavigate } from "react-router";
import type { Route } from "./+types/edit-contact";

import { getContact, updateContact } from "../data";
import { flash, requireUser } from "../sessions.server";

export async function loader({ params, request }: Route.LoaderArgs) {
  await requireUser(request);
  const contact = await getContact(params.contactId);
  if (!contact) {
    throw new Response("Not Found", { status: 404 });
  }
  return { contact };
}

// The checks of the form validation guide: the errors come back with a 400
// and the form shows them beside its fields.
export async function action({ params, request }: Route.ActionArgs) {
  await requireUser(request);
  const formData = await request.formData();
  const updates = Object.fromEntries(formData) as Record<string, string>;
  const errors: Record<string, string> = {};
  if (!(updates.first || "").trim() && !(updates.last || "").trim()) {
    errors.name = "Enter a first or a last name.";
  }
  if (updates.twitter && !updates.twitter.startsWith("@")) {
    errors.twitter = "A Twitter handle starts with @.";
  }
  // A picture of another site, or one of the app itself.
  if (updates.avatar && !/^(https:\/\/|\/[^/])/.test(updates.avatar)) {
    errors.avatar = "An avatar URL starts with https://.";
  }
  if (Object.keys(errors).length > 0) {
    return data({ errors }, { status: 400 });
  }
  await updateContact(params.contactId, updates);
  return redirect(`/contacts/${params.contactId}`, {
    headers: await flash(request, "Contact saved."),
  });
}

export default function EditContact({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { contact } = loaderData;
  const errors = actionData?.errors;
  const navigate = useNavigate();

  return (
    <Form key={contact.id} id="contact-form" method="post">
      <p>
        <span>Name</span>
        <input
          aria-label="First name"
          defaultValue={contact.first}
          name="first"
          placeholder="First"
          type="text"
        />
        <input
          aria-label="Last name"
          defaultValue={contact.last}
          name="last"
          placeholder="Last"
          type="text"
        />
      </p>
      {errors?.name ? <em className="error">{errors.name}</em> : null}
      <label>
        <span>Twitter</span>
        <input
          defaultValue={contact.twitter}
          name="twitter"
          placeholder="@jack"
          type="text"
        />
      </label>
      {errors?.twitter ? <em className="error">{errors.twitter}</em> : null}
      <label>
        <span>Avatar URL</span>
        <input
          aria-label="Avatar URL"
          defaultValue={contact.avatar}
          name="avatar"
          placeholder="https://example.com/avatar.jpg"
          type="text"
        />
      </label>
      {errors?.avatar ? <em className="error">{errors.avatar}</em> : null}
      <label>
        <span>Notes</span>
        <textarea defaultValue={contact.notes} name="notes" rows={6} />
      </label>
      <p>
        <button type="submit">Save</button>
        <button onClick={() => navigate(-1)} type="button">
          Cancel
        </button>
      </p>
    </Form>
  );
}
