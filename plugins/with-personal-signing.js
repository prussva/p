/**
 * Personal builds (EXPO_PUBLIC_APP_ID set, see app.ids.js) are signed with a
 * free Apple "Personal Team", which refuses Push Notifications and Associated
 * Domains. Remove those entitlements there. Local notifications still work;
 * official builds are untouched.
 */
const { withEntitlementsPlist } = require("expo/config-plugins");
const { IS_OFFICIAL } = require("../app.ids");

const UNSUPPORTED = ["aps-environment", "com.apple.developer.associated-domains"];

module.exports = function withPersonalSigning(config) {
  if (IS_OFFICIAL) { return config; }
  return withEntitlementsPlist(config, mod => {
    for (const key of UNSUPPORTED) { delete mod.modResults[key]; }
    return mod;
  });
};
