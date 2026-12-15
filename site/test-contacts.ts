
////////////////////////////////////////////////////////////////////////////////
// The test pack's own contacts, beside the tutorial's: the features read and
// change these, and put back what they change.
[
  { first: "Ivy", last: "Example", twitter: "@ivy_example", notes: "Ivy keeps the garden." },
  { first: "Oak", last: "Example", twitter: "@oak_example", notes: "Oak builds the shelves.", favorite: true },
  { first: "Elm", last: "Example", notes: "Elm has no handle." },
].forEach((contact) => {
  fakeContacts.create({
    ...contact,
    id: `${contact.first.toLowerCase()}-example`,
    avatar: "/avatar.svg",
  });
});
