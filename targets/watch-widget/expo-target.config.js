/** Watch face complications, embedded in the watch app by `npx expo prebuild` (@bacons/apple-targets). */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
const { WATCH_GROUP } = require("../../app.ids");

module.exports = () => ({
  type: "watch-widget",
  name: "PapillonWatchWidgets",
  displayName: "Papillon",
  bundleIdentifier: ".watchkitapp.widgets",
  deploymentTarget: "10.0",
  colors: { $accent: "#29947A" },
  frameworks: ["SwiftUI", "WidgetKit"],
  entitlements: {
    "com.apple.security.application-groups": [WATCH_GROUP],
  },
});
