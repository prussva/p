import PackageJSON from "./package.json" with { type: "json" };
import AppIds from "./app.ids.js";

// versionCode: seconds since 2020-01-01 UTC — unique, strictly increasing, well under the 2.1e9 cap
const androidVersionCode = Math.floor(Date.now() / 1000) - 1577836800;

export default {
  expo: {
    name: "Papillon",
    slug: "papillon",
    version: PackageJSON.version,
    orientation: "default",
    icon: "./assets/images/icon.png",
    scheme: ["papillon", "izly", "skoapp-prod"],
    platforms: ["ios", "android"],
    userInterfaceStyle: "automatic",
    ios: {
      // Your own Apple team (Xcode › Settings › Accounts). Papillon's team only signs official builds.
      appleTeamId: process.env.APPLE_TEAM_ID || undefined,
      appStoreUrl:
        "https://apps.apple.com/us/app/papillon-lappli-scolaire/id6477761165",
      bundleIdentifier: AppIds.BUNDLE_ID,
      // Universal links only work for the official app (and need a paid Apple team).
      associatedDomains: AppIds.IS_OFFICIAL ? ["applinks:getpapillon.xyz"] : undefined,
      icon: "./assets/app.icon",
      minimumOSVersion: "17.6",
      deploymentTarget: "17.6",
      infoPlist: {
        AppGroupIdentifier: AppIds.APP_GROUP,
        CFBundleURLTypes: [
          {
            CFBundleURLSchemes: ["papillon", "izly", "skoapp-prod"],
          },
        ],
        CFBundleLocalizations: [
          "fr",
          "en",
          "br",
          "pt",
          "de",
          "es",
          "tr",
          "ja",
          "ru",
          "ko",
          "af",
          "ar",
          "el",
          "hi",
          "nl",
          "pl",
          "ro",
          "sq",
          "uk",
          "vi",
          "bg",
          "bn",
          "cs",
          "da",
          "fi",
          "he",
          "hu",
          "id",
          "no",
          "sk",
          "sv",
          "sw",
          "th",
          "it",
          "fa",
          "ur",
          "ms",
          "hr",
          "et",
        ],
        CADisableMinimumFrameDurationOnPhone: true,
        LSApplicationQueriesSchemes: ["maps"],
      },
      entitlements: {
        "com.apple.security.application-groups": [
          AppIds.APP_GROUP,
          AppIds.IOS_GROUP,
        ],
      },
      supportsTablet: true,
      config: {
        usesNonExemptEncryption: false,
      },
    },
    android: {
      versionCode: androidVersionCode,
      package: "xyz.getpapillon.app",
      blockedPermissions: [
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_MEDIA_VIDEO",
      ],
      adaptiveIcon: {
        foregroundImage: "./assets/images/adaptive-icon.png",
        backgroundColor: "#ffffff",
        monochromeImage: "./assets/images/monochrome-icon.png",
      },
      supportsTablet: true,
      predictiveBackGestureEnabled: false,
    },
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      // First on purpose: mods run last-registered first, so this one runs after the others.
      "./plugins/with-personal-signing",
      "expo-router",
      "expo-status-bar",
      "expo-font",
      "expo-video",
      [
        "expo-audio",
        {
          enableBackgroundPlayback: false,
        },
      ],
      "expo-localization",
      "expo-asset",
      "@react-native-community/datetimepicker",
      [
        "expo-splash-screen",
        {
          backgroundColor: "#29947A",
          image: "./assets/images/logotype.png",
          imageWidth: 240,
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission:
            "Papillon utilise ta galerie pour te permettre de personnaliser ta photo de profil",
        },
      ],
      "expo-web-browser",
      "expo-secure-store",
      [
        "expo-location",
        {
          locationWhenInUsePermission:
            "Papillon utilise ton emplacement pour trouver les établissements autour de toi.",
          cameraPermission:
            "Papillon utilise ta caméra pour scanner des QR-codes pour te connecter, pour capturer des documents, ou pour des fonctionnalités amusantes telles que les réactions.",
        },
      ],
      [
        "react-native-edge-to-edge",
        {
          android: {
            parentTheme: "Material3",
            enforceNavigationBarContrast: false,
          },
        },
      ],
      [
        "expo-build-properties",
        {
          android: {
            enable16KbPageSizes: true,
          },
          ios: {
            extraPods: [
              { name: "SDWebImage", modular_headers: true },
              { name: "SDWebImageSVGCoder", modular_headers: true },
            ],
            buildReactNativeFromSource: false,
            ccacheEnabled: true,
          },
        },
      ],
      [
        "@getpapillon/papillonkit",
        { storageAppGroup: AppIds.APP_GROUP, databaseAppGroup: AppIds.IOS_GROUP },
      ],
      "./plugins/with-ios-native-files",
      "./plugins/with-android-gradle-properties-newline",
      // Apple Watch app + complications from targets/ (generated on prebuild).
      "@bacons/apple-targets",
    ],
    experiments: {
      typedRoutes: true,
    },
  },
};
