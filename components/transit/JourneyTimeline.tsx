import { Papicons } from "@getpapillon/papicons";
import { useTheme } from "expo-router/react-navigation";
import { t } from "i18next";
import React from "react";
import { View } from "react-native";

import type { Journey, JourneyLeg } from "@/services/transit/types";
import Typography from "@/ui/components/Typography";
import { formatClock, formatDistance, formatMinutes } from "@/utils/transit/plan";

import { DISRUPTION_COLORS, LineBadge } from "./LineBadge";

const TIME_WIDTH = 50;
const RAIL_WIDTH = 22;

const Node = ({ time, title, subtitle, color, filled }: { time?: number; title: string; subtitle?: string; color: string; filled?: boolean }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: 30 }}>
      <View style={{ width: TIME_WIDTH }}>
        {time ? <Typography variant="body1" weight="semibold">{formatClock(time)}</Typography> : null}
      </View>
      <View style={{ width: RAIL_WIDTH, alignItems: "center" }}>
        <View
          style={{
            width: 14,
            height: 14,
            borderRadius: 7,
            borderWidth: 3,
            borderColor: color,
            backgroundColor: filled ? color : colors.card,
          }}
        />
      </View>
      <View style={{ flex: 1, paddingLeft: 10 }}>
        <Typography variant="title" numberOfLines={2}>{title}</Typography>
        {subtitle ? <Typography variant="body2" color="secondary" numberOfLines={1}>{subtitle}</Typography> : null}
      </View>
    </View>
  );
};

const Rail = ({ color, dotted, children }: { color: string; dotted?: boolean; children: React.ReactNode }) => (
  <View style={{ flexDirection: "row", alignItems: "stretch" }}>
    <View style={{ width: TIME_WIDTH }} />
    <View style={{ width: RAIL_WIDTH, alignItems: "center", paddingVertical: 2 }}>
      {dotted ? (
        <View style={{ flex: 1, justifyContent: "space-evenly", alignItems: "center", paddingVertical: 2 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <View key={i} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />
          ))}
        </View>
      ) : (
        <View style={{ flex: 1, width: 6, borderRadius: 3, backgroundColor: color }} />
      )}
    </View>
    <View style={{ flex: 1, paddingLeft: 10, paddingVertical: 10, gap: 4 }}>{children}</View>
  </View>
);

const Segment = ({ leg }: { leg: JourneyLeg }) => {
  const { colors } = useTheme();
  const muted = colors.text + "40";

  if (leg.kind === "walk") {
    const distance = formatDistance(leg.distance);
    return (
      <Rail color={muted} dotted>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Papicons name="Walk" size={18} color={colors.text + "9F"} />
          <Typography variant="body1" color="secondary">
            {[t("Transport_Walk"), formatMinutes(leg.duration), distance].filter(Boolean).join(" · ")}
          </Typography>
        </View>
      </Rail>
    );
  }

  if (leg.kind === "wait") {
    return (
      <Rail color={muted} dotted>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Papicons name="Clock" size={18} color={colors.text + "9F"} />
          <Typography variant="body1" color="secondary">{`${t("Transport_Wait")} · ${formatMinutes(leg.duration)}`}</Typography>
        </View>
      </Rail>
    );
  }

  const intermediate = Math.max(leg.stops.length - 1, 1);
  return (
    <Rail color={leg.line.color}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <LineBadge line={leg.line} size={24} />
        <Typography variant="body1" weight="semibold" numberOfLines={1} style={{ flex: 1 }}>
          {leg.line.direction ? `${t("Transport_Direction")} ${leg.line.direction}` : leg.line.name ?? leg.line.code}
        </Typography>
      </View>
      <Typography variant="body2" color="secondary">
        {`${formatClock(leg.departure)} · ${t("Transport_Stops", { count: intermediate })} · ${formatMinutes(leg.duration)}`}
      </Typography>
      {leg.realtime && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#26B9A0" }} />
          <Typography variant="body2" weight="semibold" color="#1E9E88">
            {leg.scheduledDeparture
              ? `${t("Transport_Realtime")} · ${t("Transport_Scheduled_At")} ${formatClock(leg.scheduledDeparture)}`
              : t("Transport_Realtime")}
          </Typography>
        </View>
      )}
      {leg.disruptions.map(d => (
        <View key={d.id} style={{ flexDirection: "row", alignItems: "flex-start", gap: 5 }}>
          <Papicons name="AlertTriangle" size={16} color={DISRUPTION_COLORS[d.level]} />
          <Typography variant="body2" weight="semibold" color={DISRUPTION_COLORS[d.level]} numberOfLines={2} style={{ flex: 1 }}>
            {d.title}
          </Typography>
        </View>
      ))}
    </Rail>
  );
};

/** Every step of a journey on one rail: walking dotted, rides in their line's color. */
export const JourneyTimeline = ({ journey, origin, destination }: { journey: Journey; origin: string; destination: string }) => {
  const { colors } = useTheme();
  const legs = journey.legs;
  const neutral = colors.text + "60";

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 20, borderCurve: "continuous", padding: 16, paddingRight: 14 }}>
      <Node time={journey.departure} title={origin} color={legs[0]?.kind === "transit" ? legs[0].line.color : neutral} />
      {legs.map((leg, i) => {
        const last = i === legs.length - 1;
        const next = legs[i + 1];
        const nodeColor = leg.kind === "transit" ? leg.line.color : next?.kind === "transit" ? next.line.color : neutral;
        return (
          <React.Fragment key={i}>
            <Segment leg={leg} />
            {last ? (
              <Node time={journey.arrival} title={destination} color={colors.primary} filled />
            ) : leg.kind !== "wait" && "to" in leg ? (
              <Node
                time={leg.arrival}
                title={leg.to.name}
                subtitle={next?.kind === "transit" && leg.kind === "transit" ? t("Transport_Transfer") : undefined}
                color={nodeColor}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </View>
  );
};

export default JourneyTimeline;
