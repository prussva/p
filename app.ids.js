/**
 * Bundle and App Group identifiers, shared by app.config.ts, the JS code and
 * the watch targets. Official Papillon builds keep Papillon's ids. A personal
 * build sets EXPO_PUBLIC_APP_ID in .env.local (npm run setup-apple), because
 * Papillon's ids are registered to Papillon's Apple team.
 */
const OFFICIAL_ID = "xyz.getpapillon.ios";
const BUNDLE_ID = (process.env.EXPO_PUBLIC_APP_ID || OFFICIAL_ID).trim();
const IS_OFFICIAL = BUNDLE_ID === OFFICIAL_ID;

module.exports = {
  BUNDLE_ID,
  IS_OFFICIAL,
  /** Keychain / MMKV group (stores/global/encryption.ts). */
  APP_GROUP: IS_OFFICIAL ? "group.xyz.getpapillon" : `group.${BUNDLE_ID}.shared`,
  /** Database + intents group. */
  IOS_GROUP: `group.${BUNDLE_ID}`,
  /** Watch app ⇄ complications group (targets/watch*). */
  WATCH_GROUP: `group.${BUNDLE_ID}.watch`,
};
