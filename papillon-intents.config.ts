import type { PapillonIntentsConfig } from "papillon-intents";
import AppIds from "./app.ids.js";
import { entities } from "./intents/entities";
import { intents } from "./intents/intents";

const config: PapillonIntentsConfig = {
  settings: {
    appGroup: AppIds.IOS_GROUP,
    defaultTimeoutMs: 25000,
    logLevel: "warn",
    backgroundLaunch: true,
    cache: { enabled: true, ttlMs: 5 * 60 * 1000 },
    donations: { enabled: true },
    spotlight: { enabled: false },
  },
  entities,
  intents,
};

export default config;
