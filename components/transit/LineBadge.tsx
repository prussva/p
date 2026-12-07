import { Papicons } from "@getpapillon/papicons";
import { useTheme } from "expo-router/react-navigation";
import React from "react";
import { Text, View } from "react-native";

import type { TransitLine, TransitMode } from "@/services/transit/types";

const MODE_ICONS: Partial<Record<TransitMode, string>> = {
  bus: "Bus",
  tram: "Bus",
  train: "Metro",
  rer: "Metro",
  ferry: "Bus",
  cable: "Bus",
  other: "Bus",
};

/** A line's code on its own color, round like the signs in stations. */
export const LineBadge = ({ line, size = 22 }: { line: TransitLine; size?: number }) => (
  <View
    style={{
      backgroundColor: line.color,
      height: size,
      minWidth: size,
      paddingHorizontal: line.code.length > 2 ? size * 0.27 : 0,
      borderRadius: 80,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <Text
      numberOfLines={1}
      style={{ color: line.textColor, fontSize: size * 0.64, fontFamily: "bold", textAlign: "center", includeFontPadding: false }}
    >
      {line.code}
    </Text>
  </View>
);

/** The network sign in front of the badges: the circled "M" for metros, a pictogram otherwise. */
export const ModeSign = ({ mode, size = 22, color }: { mode: TransitMode; size?: number; color?: string }) => {
  const { colors } = useTheme();
  const tint = color ?? colors.text + "9F";
  if (mode === "metro") {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size,
          borderWidth: size * 0.09,
          borderColor: tint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ color: tint, fontSize: size * 0.6, fontFamily: "bold", includeFontPadding: false }}>M</Text>
      </View>
    );
  }
  return <Papicons name={MODE_ICONS[mode] ?? "Bus"} size={size} color={tint} />;
};

/** "Ⓜ ④ ⑪ ②": the mode of the first ride, then every line, `max` of them at most. */
export const LineBadges = ({ lines, max = 3, size = 22 }: { lines: TransitLine[]; max?: number; size?: number }) => {
  const { colors } = useTheme();
  if (lines.length === 0) { return null; }
  const shown = lines.slice(0, max);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, flexShrink: 0 }}>
      <ModeSign mode={lines[0].mode} size={size} />
      {shown.map((line, i) => <LineBadge key={`${line.code}-${i}`} line={line} size={size} />)}
      {lines.length > shown.length && (
        <View
          style={{
            borderColor: colors.text + "9F",
            borderWidth: 1,
            height: size,
            paddingHorizontal: 6,
            borderRadius: 80,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: colors.text + "9F", fontSize: size * 0.6, fontFamily: "bold" }}>
            +{lines.length - shown.length}
          </Text>
        </View>
      )}
    </View>
  );
};

export const DISRUPTION_COLORS = { info: "#0A84FF", warning: "#E8901C", blocking: "#D93A3A" } as const;
