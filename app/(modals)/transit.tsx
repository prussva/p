import { Papicons } from "@getpapillon/papicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "expo-router/react-navigation";
import { t } from "i18next";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { Image, Platform, RefreshControl, ScrollView, TouchableOpacity, View } from "react-native";
import MapView, { LatLng as MapLatLng, Marker, Polyline } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DISRUPTION_COLORS, LineBadges } from "@/components/transit/LineBadge";
import JourneyTimeline from "@/components/transit/JourneyTimeline";
import { AvailableTransportServices } from "@/constants/AvailableTransportServices";
import type { Journey, LatLng } from "@/services/transit/types";
import { useAccountStore } from "@/stores/account";
import ChipButton from "@/ui/components/ChipButton";
import Icon from "@/ui/components/Icon";
import Typography from "@/ui/components/Typography";
import List from "@/ui/new/List";
import { mapsAppName, openTripInMaps } from "@/utils/transit/openMaps";
import { formatClock, formatMinutes, isCurrentLocation, tripEnds, useSchoolTrip } from "@/utils/transit/plan";

const MAP_HEIGHT = 330;

const toMap = ([latitude, longitude]: LatLng): MapLatLng => ({ latitude, longitude });

/** The points to draw for each leg: its shape, or its ends when the provider gave none. */
const legPath = (leg: Journey["legs"][number]): LatLng[] => {
  if (leg.kind === "wait") { return []; }
  if (leg.path.length > 1) { return leg.path; }
  if (leg.kind === "transit" && leg.stops.some(s => s.coord)) {
    return leg.stops.flatMap(s => (s.coord ? [s.coord] : []));
  }
  return [leg.from.coord, leg.to.coord].filter(Boolean) as LatLng[];
};

const JourneyMap = ({ journey, schoolColor }: { journey?: Journey; schoolColor: string }) => {
  const { colors, dark } = useTheme();
  const map = useRef<MapView>(null);

  const all = useMemo(() => (journey ? journey.legs.flatMap(legPath).map(toMap) : []), [journey]);
  const first = all[0];
  const last = all[all.length - 1];

  const fit = useCallback(() => {
    if (all.length > 1) {
      map.current?.fitToCoordinates(all, { edgePadding: { top: 70, right: 40, bottom: 60, left: 40 }, animated: false });
    }
  }, [all]);

  return (
    <MapView
      ref={map}
      style={{ height: MAP_HEIGHT, width: "100%" }}
      onMapReady={fit}
      onLayout={fit}
      showsUserLocation
      showsPointsOfInterest={false}
      showsCompass={false}
      userInterfaceStyle={dark ? "dark" : "light"}
      toolbarEnabled={false}
    >
      {journey?.legs.map((leg, i) => {
        const coordinates = legPath(leg).map(toMap);
        if (coordinates.length < 2) { return null; }
        return leg.kind === "transit" ? (
          <Polyline key={i} coordinates={coordinates} strokeColor={leg.line.color} strokeWidth={6} lineCap="round" lineJoin="round" zIndex={2} />
        ) : (
          <Polyline key={i} coordinates={coordinates} strokeColor={dark ? "#FFFFFFAA" : "#00000070"} strokeWidth={4} lineDashPattern={[1, 8]} lineCap="round" zIndex={1} />
        );
      })}

      {journey?.legs.flatMap((leg, i) =>
        leg.kind === "transit" && leg.from.coord
          ? [
            <Marker key={`board-${i}`} coordinate={toMap(leg.from.coord)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: leg.line.color, backgroundColor: "#FFF" }} />
            </Marker>,
          ]
          : []
      )}

      {first && (
        <Marker coordinate={first} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 4, borderColor: "#FFF", backgroundColor: colors.text, shadowOpacity: 0.25, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } }} />
        </Marker>
      )}
      {last && (
        <Marker coordinate={last} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: "#FFF", backgroundColor: schoolColor, alignItems: "center", justifyContent: "center", shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }}>
            <Papicons name="GraduationHat" size={18} color="#FFF" />
          </View>
        </Marker>
      )}
    </MapView>
  );
};

/** One of the other departures, as a chip: "07:43 · 29 min". */
const Option = ({ journey, selected, onPress }: { journey: Journey; selected: boolean; onPress: () => void }) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        backgroundColor: colors.card,
        borderRadius: 18,
        borderCurve: "continuous",
        paddingVertical: 10,
        paddingHorizontal: 14,
        gap: 6,
        borderWidth: 2,
        borderColor: selected ? colors.primary : "transparent",
      }}
    >
      <Typography variant="title" weight="bold">{`${formatClock(journey.departure)} → ${formatClock(journey.arrival)}`}</Typography>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <LineBadges lines={journey.lines} size={18} max={3} />
        <Typography variant="body2" color="secondary">{formatMinutes(journey.duration)}</Typography>
        {journey.disrupted && journey.disrupted !== "info" && (
          <Papicons name="AlertTriangle" size={15} color={DISRUPTION_COLORS[journey.disrupted]} />
        )}
      </View>
    </TouchableOpacity>
  );
};

export default function TransitModal() {
  const params = useLocalSearchParams<{ isDeparture?: string; targetTime?: string }>();
  const isDeparture = params.isDeparture !== "0";
  const targetTime = Number(params.targetTime ?? Math.floor(Date.now() / 1000));

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const transport = useAccountStore(state => state.accounts.find(a => a.id === state.lastUsedAccount)?.transport);

  const { journeys, loading, error, reload } = useSchoolTrip({ transport, isDeparture, targetTime, count: 4 });
  const [selected, setSelected] = useState(0);
  const journey = journeys[Math.min(selected, journeys.length - 1)];

  const { from, to } = tripEnds(transport, isDeparture);
  const placeName = (address = from) =>
    isCurrentLocation(address) ? t("Settings_Transport_Current_Position") : address?.firstTitle ?? "";

  const app = AvailableTransportServices.find(s => s.id === transport?.defaultApp);
  const disruptions = journey?.disruptions.filter((d, i, all) => all.findIndex(o => o.id === d.id) === i) ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <JourneyMap journey={journey} schoolColor={colors.primary} />

      <View style={{ position: "absolute", top: Platform.OS === "ios" ? 14 : insets.top + 8, right: 16, zIndex: 10 }}>
        <ChipButton single icon="cross" onPress={() => router.back()} />
      </View>

      <List
        style={{
          flex: 1,
          marginTop: -24,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          backgroundColor: colors.overground,
        }}
        safeHorizontalPadding={16}
        contentContainerStyle={{ paddingTop: 20, paddingBottom: insets.bottom + 24 }}
        refreshControl={<RefreshControl refreshing={loading && journeys.length > 0} onRefresh={reload} />}
      >
        <List.View id="transit-summary" style={{ gap: 6, marginBottom: 12 }}>
          {journey ? (
            <>
              <Typography variant="h3" weight="bold">
                {`${isDeparture ? t("Transport_Leave_At_Short") : t("Transport_Leave_At")} ${formatClock(journey.departure)}`}
              </Typography>
              <Typography variant="body1" color="secondary">
                {[
                  `${t("Transport_Arrive_At")} ${formatClock(journey.arrival)}`,
                  formatMinutes(journey.duration),
                  journey.transfers > 0 ? t("Transport_Transfers", { count: journey.transfers }) : t("Transport_Direct"),
                ].join(" · ")}
              </Typography>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                <LineBadges lines={journey.lines} size={26} max={6} />
                {journey.walking > 0 && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                    <Papicons name="Walk" size={20} color={colors.text + "9F"} />
                    <Typography variant="body1" color="secondary">{formatMinutes(journey.walking)}</Typography>
                  </View>
                )}
              </View>
            </>
          ) : (
            <>
              <Typography variant="h3" weight="bold">
                {loading ? t("Transport_Searching") : t(`${error ?? "Transport_Error_No_Route"}_Title`)}
              </Typography>
              {!loading && (
                <Typography variant="body1" color="secondary">{t(`${error ?? "Transport_Error_No_Route"}_Description`)}</Typography>
              )}
            </>
          )}
        </List.View>

        {disruptions.length > 0 && (
          <List.Section id="transit-disruptions">
            <List.SectionTitle>
              <Icon opacity={0.5} size={20}>
                <Papicons name="AlertTriangle" />
              </Icon>
              <Typography variant="body1" weight="semibold" color="secondary" style={{ flex: 1 }}>
                {t("Transport_Disruptions")}
              </Typography>
            </List.SectionTitle>
            {disruptions.map(d => (
              <List.Item key={d.id}>
                <List.Leading>
                  <Papicons name="AlertTriangle" size={24} color={DISRUPTION_COLORS[d.level]} />
                </List.Leading>
                <Typography variant="title" color={DISRUPTION_COLORS[d.level]}>
                  {d.line ? `${d.line} · ${d.title}` : d.title}
                </Typography>
                {d.message && d.message !== d.title ? (
                  <Typography variant="body2" color="secondary" numberOfLines={5}>{d.message}</Typography>
                ) : null}
              </List.Item>
            ))}
          </List.Section>
        )}

        {journeys.length > 1 && (
          <List.View id="transit-options" style={{ marginBottom: 12 }}>
            <Typography variant="body1" weight="semibold" color="secondary" style={{ marginBottom: 8 }}>
              {isDeparture ? t("Transport_Other_Departures") : t("Transport_Later_Departures")}
            </Typography>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16 }}>
              <View style={{ width: 8 }} />
              {journeys.map((j, i) => (
                <Option key={`${j.departure}-${i}`} journey={j} selected={j === journey} onPress={() => setSelected(i)} />
              ))}
              <View style={{ width: 8 }} />
            </ScrollView>
          </List.View>
        )}

        {journey && (
          <List.View id="transit-steps" style={{ marginBottom: 12 }}>
            <Typography variant="body1" weight="semibold" color="secondary" style={{ marginBottom: 8 }}>
              {t("Transport_Itinerary")}
            </Typography>
            <JourneyTimeline journey={journey} origin={placeName(from)} destination={placeName(to)} />
          </List.View>
        )}

        <List.Section id="transit-open">
          <List.Item onPress={() => void openTripInMaps(transport, isDeparture, targetTime)}>
            <List.Leading>
              {app ? (
                <Image source={app.icon} style={{ width: 28, height: 28, borderRadius: 8 }} />
              ) : (
                <Papicons name="MapPin" />
              )}
            </List.Leading>
            <Typography variant="title">{`${t("Transport_Open_In")} ${mapsAppName(transport)}`}</Typography>
            <List.Trailing>
              <Papicons name="ExternalLink" size={20} color={colors.text + "80"} />
            </List.Trailing>
          </List.Item>
        </List.Section>

        <List.View id="transit-credits" style={{ marginTop: 10 }}>
          <Typography variant="caption" color="secondary" align="center">
            {t("Transport_Credits")}
          </Typography>
        </List.View>
      </List>
    </View>
  );
}
