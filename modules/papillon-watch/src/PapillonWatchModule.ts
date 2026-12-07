import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";

type NativeWatch = {
  isSupported(): boolean;
  isWatchAppInstalled(): boolean;
  send(json: string): boolean;
};

const native: NativeWatch | null =
  Platform.OS === "ios" ? requireOptionalNativeModule<NativeWatch>("PapillonWatch") : null;

export const watchIsSupported = (): boolean => native?.isSupported() ?? false;
export const watchAppInstalled = (): boolean => native?.isWatchAppInstalled() ?? false;
export const sendToWatch = (json: string): boolean => native?.send(json) ?? false;
