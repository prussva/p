import React from "react";
import { Text, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";

import type { ManualInfo } from "@/constants/manuals";
import adjust from "@/utils/adjustColor";

/**
 * A drawn cover: the book's color, title and level. Publishers' covers are
 * their artwork, so the app never shows them.
 */
export const ManualCover = ({ manual, width = 52 }: { manual: ManualInfo; width?: number }) => {
  const height = width * 1.32;
  const s = width / 52;
  return (
    <View style={{ width, height, borderRadius: 6 * s, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }}>
      <LinearGradient
        colors={[adjust(manual.color, 0.15), adjust(manual.color, -0.25)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1, padding: 5 * s, justifyContent: "space-between" }}
      >
        <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4 * s, backgroundColor: "#00000030" }} />
        <Text numberOfLines={3} style={{ color: "#FFF", fontFamily: "bold", fontSize: 8.5 * s, lineHeight: 10 * s, marginLeft: 3 * s }}>
          {manual.title}
        </Text>
        <View style={{ alignSelf: "flex-end", backgroundColor: "#FFFFFF", borderRadius: 4 * s, paddingHorizontal: 4 * s, paddingVertical: 1 * s }}>
          <Text style={{ color: adjust(manual.color, -0.3), fontFamily: "bold", fontSize: 9 * s }}>{manual.level}</Text>
        </View>
      </LinearGradient>
    </View>
  );
};

export default ManualCover;
