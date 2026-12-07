import { Papicons } from "@getpapillon/papicons";
import { useRouter } from "expo-router";
import { useTheme } from "expo-router/react-navigation";
import * as React from "react";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";

import { DISRUPTION_COLORS, LineBadges } from "@/components/transit/LineBadge";
import type { TransportStorage } from "@/stores/account/types";
import Typography from "@/ui/components/Typography";
import { mapsAppName, openTripInMaps } from "@/utils/transit/openMaps";
import { formatClock, getTransitProvider, isCurrentLocation, useSchoolTrip } from "@/utils/transit/plan";

const Dot = ({ opacity }: { opacity: number }) => {
  const theme = useTheme();
  return <View style={{ width: 7, height: 7, borderRadius: 7, backgroundColor: theme.colors.text, opacity }} />;
};

export interface TransitProps {
  /** true: home → school before the first course. false: school → home after the last one. */
  isDeparture: boolean;
  transport?: TransportStorage;
  /** Unix seconds */
  targetTime: number;
}

/**
 * The row above the first course (and below the last one) of the calendar:
 * "Ⓜ ④ ⑪ ② Lycée Schröder — Partez à 07:43". It follows the timetable, the
 * real-time schedules and the disruptions; a tap opens the itinerary.
 */
export const Transit = ({ isDeparture, transport, targetTime }: TransitProps): React.ReactNode | null => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  const homeAddress = transport?.homeAddress;
  const schoolAddress = transport?.schoolAddress;
  const hidden = !homeAddress || !schoolAddress || (isCurrentLocation(homeAddress) && !isDeparture);
  // Planning from "here" only means something for today.
  const isToday = new Date(targetTime * 1000).toDateString() === new Date().toDateString();
  const hasProvider = !!getTransitProvider(transport);
  const canPlan = hasProvider && !hidden && (!isCurrentLocation(homeAddress) || isToday);

  const { journey, loading, error } = useSchoolTrip({ transport, isDeparture, targetTime, count: 3, enabled: canPlan });

  if (hidden) { return null; }

  const secondary = theme.colors.text + "9F";
  const destination = (isDeparture ? schoolAddress : homeAddress)?.firstTitle ?? "";
  const past = journey ? journey.departure * 1000 < Date.now() : false;
  const alert = journey?.disrupted && journey.disrupted !== "info" ? DISRUPTION_COLORS[journey.disrupted] : undefined;

  const open = () => {
    if (journey) {
      router.push({
        pathname: "/(modals)/transit",
        params: { isDeparture: isDeparture ? "1" : "0", targetTime: String(targetTime) },
      });
    } else {
      void openTripInMaps(transport, isDeparture, targetTime);
    }
  };

  let subtitle: string;
  if (journey) {
    subtitle = isDeparture
      ? `${t("Transport_Leave_At_Short")} ${formatClock(journey.departure)}`
      : `${t("Transport_Leave_At")} ${formatClock(journey.departure)} · ${t("Transport_Arrive_At")} ${formatClock(journey.arrival)}`;
  } else if (loading) {
    subtitle = t("Transport_Searching");
  } else {
    subtitle = `${t("Transport_Open_In")} ${mapsAppName(transport)}`;
  }

  return (
    <TouchableOpacity
      style={{ minHeight: 60, flexDirection: "row", gap: 12, alignItems: "center", opacity: past ? 0.5 : 1 }}
      onPress={open}
      onLongPress={() => void openTripInMaps(transport, isDeparture, targetTime)}
      accessibilityRole="button"
    >
      <View
        style={{
          width: 57,
          height: 60,
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          flexDirection: isDeparture ? "column" : "column-reverse",
        }}
      >
        <Dot opacity={theme.dark ? 0.2 : 0.05} />
        <Dot opacity={theme.dark ? 0.25 : 0.1} />
        <Dot opacity={theme.dark ? 0.3 : 0.2} />
      </View>

      {error && hasProvider ? (
        <View style={{ flex: 1, justifyContent: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Papicons name="Cross" size={20} color={secondary} />
            <Typography variant="title" color={secondary} numberOfLines={1} style={{ flex: 1 }}>
              {t(`${error}_Title`)}
            </Typography>
          </View>
          <Typography variant="body2" color="secondary" numberOfLines={1}>
            {t(`${error}_Description`)}
          </Typography>
        </View>
      ) : (
        <View style={{ flex: 1, justifyContent: "center", gap: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {journey && journey.lines.length > 0 ? (
              <LineBadges lines={journey.lines} />
            ) : (
              <Papicons name={journey ? "Walk" : "ArrowRightBox"} size={22} color={secondary} />
            )}
            <Typography variant="title" color={secondary} numberOfLines={1} style={{ flex: 1 }}>
              {destination}
            </Typography>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {alert && <Papicons name="AlertTriangle" size={16} color={alert} />}
            <Typography variant="body1" color={alert ?? "secondary"} numberOfLines={1}>
              {alert ? `${t("Transport_Disrupted")} · ${subtitle}` : subtitle}
            </Typography>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
};

export default Transit;
