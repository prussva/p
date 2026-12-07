import * as Linking from "expo-linking";
import { t } from "i18next";
import { Alert } from "react-native";

import { AvailableTransportServices } from "@/constants/AvailableTransportServices";
import type { TransportStorage } from "@/stores/account/types";

import { tripEnds } from "./plan";

/** Hands the trip over to the user's maps app (Apple Maps, Google Maps). */
export const openTripInMaps = async (transport: TransportStorage | undefined, isDeparture: boolean, targetTime: number) => {
  const app = AvailableTransportServices.find(el => el.id === (transport?.defaultApp ?? "google_maps"))
    ?? AvailableTransportServices[0];
  if (!app) {
    Alert.alert(t("Transport_Error_Unknown_Service_Title"), t("Transport_Error_Unknown_Service_Description"));
    return;
  }
  const { from, to } = tripEnds(transport, isDeparture);
  if (!from || !to) {
    Alert.alert(t("Transport_Error_Address_Not_Set_Title"), t("Transport_Error_Address_Not_Set_Description"));
    return;
  }
  const url = app.generateDeeplink(from, to, isDeparture, targetTime);
  if (!(await Linking.canOpenURL(url))) {
    Alert.alert(t("Transport_Error_Cant_Open_Deeplink_Title"), t("Transport_Error_Cant_Open_Deeplink_Description"));
    return;
  }
  await Linking.openURL(url);
};

export const mapsAppName = (transport?: TransportStorage) =>
  AvailableTransportServices.find(el => el.id === transport?.defaultApp)?.name ?? t("Transport_Maps_App");
