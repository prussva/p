import PostHog from "posthog-react-native";

let secrets = { POSTHOG_API_KEY: "", POSTHOG_HOST: "" };

try {
  secrets = require("../../secrets.json") ?? secrets;
} catch {
  // No secrets.json in this environment (e.g. local/dev checkout) — PostHog stays disabled below.
}

const API_KEY = secrets.POSTHOG_API_KEY;
const HOST = secrets.POSTHOG_HOST || "https://posthog.papillon.bzh";

// The PostHog client self-disables gracefully when constructed without an API
// key (it just becomes a no-op), so we always build a real instance here —
// PostHogProvider expects one and breaks on a plain object stand-in.
// Without a key (personal builds), pass a placeholder and `disabled` so the
// client stays a silent no-op instead of logging an error at every launch.
export const posthog = new PostHog(API_KEY || "phc_disabled", {
  host: HOST,
  defaultOptIn: false,
  disabled: !API_KEY,
});
