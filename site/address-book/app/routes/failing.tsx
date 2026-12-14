// The one route of the test pack's own: a loader that fails, so the suite can
// see the error page the app shows for a server error (500).
export async function loader() {
  throw new Error("The test app failed on purpose.");
}

export default function Failing() {
  return <p>This page never renders.</p>;
}
