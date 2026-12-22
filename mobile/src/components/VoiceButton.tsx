import { memo } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  Text,
} from "react-native";
import Svg, { Path, Rect, Defs, LinearGradient, Stop } from "react-native-svg";

import { blue } from "../theme/colors";
const Wave = memo(function Wave({ active }: { active: boolean }) {
  return (
    <Svg
      width="100%"
      height={180}
      viewBox="0 0 360 180"
      preserveAspectRatio="none"
    >
      <Defs>
        <LinearGradient id="wave" x1="0%" x2="100%" y1="0%" y2="0%">
          <Stop offset="0" stopColor="#36bde8" stopOpacity={0} />
          <Stop offset="0.2" stopColor="#32b9ed" />
          <Stop offset="0.55" stopColor="#5243ed" />
          <Stop offset="0.8" stopColor="#a471ff" />
          <Stop offset="1" stopColor="#be8cff" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {Array.from({ length: 29 }, (_, i) => {
        const t = i / 28;
        const points = Array.from({ length: 181 }, (_, j) => {
          const x = j * 2;
          const amplitude = (active ? 82 : 62) * Math.sin((j * Math.PI) / 180);
          const y =
            90 +
            amplitude * Math.sin(x / 30 + t * 4) * Math.cos(x / 65 - t * 2);
          return (j ? "L" : "M") + x + " " + y.toFixed(1);
        });
        return (
          <Path
            key={i}
            d={points.join(" ")}
            fill="none"
            stroke="url(#wave)"
            strokeOpacity={0.55}
            strokeWidth={0.95}
          />
        );
      })}
    </Svg>
  );
});

export function VoiceButton({
  active,
  level,
  working,
  label,
  disabled,
  onPress,
}: {
  active: boolean;
  level?: number;
  working: boolean;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <View style={{ alignItems: "center" }}>
      <View style={s.stage}>
        <Wave active={active} />
        {active && level !== undefined && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              width: 130,
              height: 130,
              borderRadius: 65,
              backgroundColor: "#f46d98",
              opacity: 0.15 + level * 0.25,
              transform: [{ scale: 1 + level * 0.36 }],
            }}
          />
        )}
        <Pressable
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          style={({ pressed }) => [
            s.mic,
            active && { backgroundColor: "#c73861" },
            { opacity: pressed || disabled ? 0.65 : 1 },
          ]}
        >
          {working ? (
            <ActivityIndicator size="large" color="white" />
          ) : (
            <Svg
              width={46}
              height={46}
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth={1.7}
              strokeLinecap="round"
            >
              {active ? (
                <Rect x="5" y="5" width="14" height="14" rx="3" fill="white" />
              ) : (
                <>
                  <Rect x="9" y="2" width="6" height="13" rx="3" />
                  <Path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6" />
                </>
              )}
            </Svg>
          )}
        </Pressable>
      </View>
      <Text
        accessibilityLiveRegion="polite"
        style={{ fontSize: 16, fontWeight: "600", color: blue }}
      >
        {label}
      </Text>
    </View>
  );
}
const s = StyleSheet.create({
  stage: { width: "100%", alignItems: "center", justifyContent: "center" },
  mic: {
    position: "absolute",
    width: 114,
    height: 114,
    borderRadius: 57,
    borderWidth: 6,
    borderColor: "#efedff",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: blue,
    boxShadow: "0px 10px 26px rgba(62,49,201,0.25)",
  },
});
