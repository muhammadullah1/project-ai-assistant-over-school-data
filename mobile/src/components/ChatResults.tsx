import { useState } from "react";
import Svg, { Path } from "react-native-svg";
import {
  Text,
  Pressable,
  StyleSheet,
  View,
  ActivityIndicator,
} from "react-native";
import type { ChatReply } from "../api/chat";
import { examples } from "../config/assistant";
import { blue, ink } from "../theme/colors";

interface Props {
  reply: ChatReply | null;
  pending: boolean;
  busy: boolean;
  ask: (question: string) => void;
  onReset?: () => void;
  status?: string;
}
export function ChatResults({
  reply,
  pending,
  busy,
  ask,
  onReset,
  status,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [more, setMore] = useState(false);
  if (pending && !reply)
    return (
      <View style={s.flex}>
        <ActivityIndicator color={blue} />
        <Text accessibilityLiveRegion="polite" style={s.note}>
          {status || "Searching school records…"}
        </Text>
      </View>
    );
  if (reply) {
    const { answer, sources, interpretedAs, suggestion } = reply;
    return (
      <>
        {reply.engine === "local model" && <Text style={s.note}>Local AI</Text>}
        {reply.engine === "model offline" && (
          <Text style={s.note}>Model offline · Direct lookup</Text>
        )}
        {interpretedAs && (
          <Text style={s.note}>Understood as “{interpretedAs}”</Text>
        )}
        {answer.split("\n").map((line, index) => {
          const admission = line.match(/\bAZ\d{5}\b/)?.[0];
          if (!index || !admission) {
            return (
              <Text
                key={index}
                selectable
                accessibilityLiveRegion={index ? "none" : "polite"}
                style={index ? s.detail : s.answer}
              >
                {line}
              </Text>
            );
          }
          return (
            <Pressable
              key={admission}
              accessibilityRole="button"
              style={s.row}
              onPress={() => ask("ADM " + admission)}
            >
              <Text style={s.example}>{line}</Text>
              <Text style={s.link}>›</Text>
            </Pressable>
          );
        })}
        {onReset &&
          reply.roster &&
          [
            reply.roster.page > 1 && "Previous page",
            !reply.roster.detailed && "Full details",
            reply.roster.page < reply.roster.pages && "Next page",
          ].map(
            (action) =>
              action && (
                <Pressable
                  key={action}
                  accessibilityRole="button"
                  onPress={() => ask(action)}
                >
                  <Text style={s.reset}>{action}</Text>
                </Pressable>
              ),
          )}
        {suggestion && (
          <Pressable accessibilityRole="button" onPress={() => ask(suggestion)}>
            <Text style={s.reset}>Search for “{suggestion}”</Text>
          </Pressable>
        )}
        {sources.length > 0 && (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sources"
              accessibilityState={{ expanded }}
              onPress={() => setExpanded(!expanded)}
              style={{ paddingVertical: 12 }}
            >
              <Text style={{ color: "#526187", fontSize: 14 }}>
                {sources.length} {sources.length === 1 ? "source" : "sources"}{" "}
                {expanded ? "⌃" : "⌄"}
              </Text>
            </Pressable>
            {expanded &&
              sources.map((label, index) => (
                <Text key={index} selectable style={s.note}>
                  {label}
                </Text>
              ))}
          </>
        )}
        {onReset && (
          <Pressable onPress={onReset} accessibilityRole="button">
            <Text style={s.reset}>Ask another question</Text>
          </Pressable>
        )}
      </>
    );
  }
  return (
    <>
      <View
        style={[s.flex, { justifyContent: "space-between", marginTop: 10 }]}
      >
        <Text style={s.heading}>Suggested questions</Text>
        <Pressable accessibilityRole="button" onPress={() => setMore(!more)}>
          <Text style={s.reset}>{more ? "Show less" : "View all"}</Text>
        </Pressable>
      </View>
      {examples.slice(0, more ? examples.length : 4).map((item, i) => (
        <Pressable
          key={item}
          accessibilityRole="button"
          disabled={busy}
          style={({ pressed }) => [s.row, pressed && { opacity: 0.55 }]}
          onPress={() => ask(item)}
        >
          <View
            style={[
              s.symbol,
              {
                backgroundColor: ["#e9efff", "#e9f8f1", "#f3ecff", "#fff2e2"][
                  i % 4
                ],
              },
            ]}
          >
            <Svg
              viewBox="0 0 24 24"
              width={21}
              height={21}
              fill="none"
              stroke={["#3966cf", "#248557", "#754abe", "#b36817"][i % 4]}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Path
                d={
                  [
                    "M2 9l10-5 10 5-10 5zM6 12v5q6 5 12 0v-5M22 9v7",
                    "M4 6h15a2 2 0 012 2v11H4a2 2 0 01-2-2V6a2 2 0 012-2h13M21 11h-6v4h6",
                    "M3 12l6 6 12-13",
                    "M6 3v4m12-4v4M3 10h18M3 5h18v16H3zM8 15h3",
                  ][i % 4]
                }
              />
            </Svg>
          </View>
          <Text style={s.example}>{item}</Text>
          <Text style={{ fontSize: 21, color: blue }}>↗</Text>
        </Pressable>
      ))}
    </>
  );
}

const s = StyleSheet.create({
  symbol: {
    width: 39,
    height: 39,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  flex: { flexDirection: "row", alignItems: "center", gap: 8 },
  note: { fontSize: 14, color: "#55668c", marginBottom: 8 },
  heading: {
    color: ink,
    fontWeight: "700",
    fontSize: 17,
    marginTop: 6,
    marginBottom: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderColor: "#e0e3f2",
  },
  example: { flex: 1, color: "#38406a", fontSize: 16, lineHeight: 23 },
  detail: { color: ink, fontSize: 16, lineHeight: 24, marginTop: 8 },
  link: { color: blue, fontSize: 22 },
  answer: { color: ink, fontSize: 17, fontWeight: "600", lineHeight: 26 },
  reset: { color: blue, fontSize: 16, fontWeight: "600", paddingVertical: 12 },
});
