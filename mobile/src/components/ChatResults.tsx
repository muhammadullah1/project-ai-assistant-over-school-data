import { Text, Pressable, StyleSheet } from "react-native";
import type { ChatReply } from "../api/chat";
import { examples } from "../config/assistant";
import { blue, ink } from "../theme/colors";

interface Props {
  reply: ChatReply | null;
  pending: boolean;
  busy: boolean;
  ask: (question: string) => void;
  onReset: () => void;
}
export function ChatResults({ reply, pending, busy, ask, onReset }: Props) {
  if (pending) return <Text style={s.heading}>Searching school records…</Text>;
  if (reply) {
    const { answer, sources, interpretedAs, suggestion } = reply;
    return (
      <>
        <Text style={s.heading}>Answer</Text>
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
        {reply.roster &&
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
            <Text style={s.heading}>Sources</Text>
            {sources.map((label, index) => (
              <Text key={index} selectable style={s.example}>
                {label}
              </Text>
            ))}
          </>
        )}
        <Pressable onPress={onReset} accessibilityRole="button">
          <Text style={s.reset}>Ask another question</Text>
        </Pressable>
      </>
    );
  }
  return (
    <>
      <Text style={s.heading}>Try asking</Text>
      {examples.map((item) => (
        <Pressable
          key={item}
          accessibilityRole="button"
          disabled={busy}
          style={({ pressed }) => [s.row, pressed && { opacity: 0.55 }]}
          onPress={() => ask(item)}
        >
          <Text style={s.example}>{item}</Text>
          <Text style={{ fontSize: 21, color: blue }}>↗</Text>
        </Pressable>
      ))}
    </>
  );
}

const s = StyleSheet.create({
  note: { fontSize: 14, color: "#55668c", marginBottom: 8 },
  heading: {
    color: ink,
    fontWeight: "700",
    fontSize: 19,
    marginTop: 32,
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
  answer: { color: ink, fontSize: 18, lineHeight: 28 },
  reset: { color: blue, fontSize: 16, fontWeight: "600", paddingVertical: 20 },
});
