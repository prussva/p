/** Apple Watch app: generated into the Xcode project by `npx expo prebuild` (@bacons/apple-targets). */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
const { WATCH_GROUP } = require("../../app.ids");

module.exports = () => ({
  type: "watch",
  name: "PapillonWatch",
  displayName: "Papillon",
  bundleIdentifier: ".watchkitapp",
  deploymentTarget: "10.0",
  icon: "../../assets/images/icon.png",
  colors: { $accent: "#29947A" },
  frameworks: ["SwiftUI", "WatchConnectivity", "WidgetKit"],
  entitlements: {
    // Shared with the complications (targets/watch-widget).
    "com.apple.security.application-groups": [WATCH_GROUP],
  },
});
