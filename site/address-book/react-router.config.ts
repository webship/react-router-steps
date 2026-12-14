import { type Config } from "@react-router/dev/config";

// The tutorial's last setting: rendered on the server, with the about page
// pre-rendered at build time. Behind a proxy that ends TLS (the router of a
// container project), the app sees http:// while the browser's Origin says
// https://, so it would refuse every form action with a 400 as a possible
// CSRF attack: the project's own address is named as an allowed origin.
export default {
  ssr: true,
  prerender: ["/about"],
  allowedActionOrigins: (process.env.ALLOWED_ACTION_ORIGINS || "")
    .split(",")
    .filter(Boolean),
} satisfies Config;
