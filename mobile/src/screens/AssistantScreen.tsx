import { useRef, useState, useEffect } from "react";
import {
  Pressable,
  Switch,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Campus } from "../components/Campus";
import { ChatDrawer } from "../components/ChatDrawer";
import { VoiceButton } from "../components/VoiceButton";
import { QuestionInput } from "../components/QuestionInput";
import { ChatResults } from "../components/ChatResults";
import { useChat } from "../hooks/useChat";
import { useSpeech } from "../hooks/useSpeech";
import { blue, ink, muted } from "../theme/colors";

export function AssistantScreen() {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [auto, setAuto] = useState(false);
  const [review, setReview] = useState(false);
  const {
    stop,
    draft,
    setDraft,
    ask,
    thread,
    busy: pending,
    chats,
    id,
    selectChat,
    removeChat,
  } = useChat();
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const [jump, setJump] = useState(false);
  const latest = thread?.turns.at(-1);
  const start = useRef(0);
  const follow = useRef(true);
  function edit(value: string) {
    setDraft(value);
    setError("");
  }
  function send(value: string, retry = false) {
    setReview(false);
    setError("");
    follow.current = true;
    void ask(value, retry);
  }
  function select(key: number | null) {
    selectChat(key);
    setMenu(false);
    setReview(false);
    setError("");
    follow.current = true;
    setJump(false);
  }
  const { voice, microphone, hasSpeech, meter, cancel } = useSpeech((text) => {
    if (auto && Platform.OS !== "web") send(text);
    else {
      edit(text);
      setReview(true);
    }
  }, setError);
  const listening = voice !== "idle";
  const busy = pending || listening;
  useEffect(() => {
    follow.current = true;
    setJump(false);
  }, [latest?.key]);
  return (
    <SafeAreaView style={s.page}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Recent chats"
            disabled={listening}
            onPress={() => setMenu(true)}
            style={s.icon}
          >
            <Svg
              width={23}
              height={23}
              viewBox="0 0 24 24"
              stroke={ink}
              strokeLinecap="round"
              strokeWidth={2}
            >
              <Path d="M3 6h18M3 12h13M3 18h9" />
            </Svg>
          </Pressable>
          <Text style={s.brand}>
            Classroom <Text style={{ color: blue }}>AI</Text>
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="New chat"
            disabled={listening}
            onPress={() => select(null)}
            style={s.icon}
          >
            <Text style={{ fontSize: 26, color: blue }}>＋</Text>
          </Pressable>
        </View>
        {menu && (
          <ChatDrawer
            {...{ chats, id, select }}
            remove={removeChat}
            close={() => setMenu(false)}
          />
        )}
        <ScrollView
          key={id ?? "home"}
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.content}
          scrollEventThrottle={60}
          onScrollBeginDrag={() => {
            follow.current = false;
          }}
          onScroll={({ nativeEvent: e }) => {
            const bottom =
              e.contentSize.height -
                e.layoutMeasurement.height -
                e.contentOffset.y <
              50;
            if (bottom) follow.current = true;
            setJump(!bottom);
          }}
          onContentSizeChange={() => {
            if (thread && follow.current)
              scroll.current?.scrollTo({ y: start.current, animated: false });
          }}
        >
          {!thread ? (
            <>
              <Campus />
              <Text style={s.title}>Ask your school</Text>
              <Text style={s.subtitle}>
                Students, classes, attendance and fees
              </Text>
              {meter && voice === "idle" && (
                <View style={s.mode}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.modeTitle}>Send after recording</Text>
                    <Text style={s.note}>
                      {auto
                        ? "Stop to ask immediately"
                        : "Review before sending"}{" "}
                      · 25s max
                    </Text>
                  </View>
                  <Switch
                    accessibilityLabel="Send after recording"
                    value={auto}
                    onValueChange={setAuto}
                    trackColor={{ true: blue }}
                  />
                </View>
              )}

              <ChatResults
                reply={null}
                busy={busy}
                pending={false}
                ask={send}
              />
            </>
          ) : (
            thread.turns.map((turn) => {
              const last = turn.key === latest?.key;
              return (
                <View
                  key={turn.key}
                  onLayout={(e) => {
                    if (last) {
                      start.current = e.nativeEvent.layout.y;
                      if (follow.current)
                        scroll.current?.scrollTo({
                          y: start.current,
                          animated: false,
                        });
                    }
                  }}
                  style={{ paddingVertical: 14 }}
                >
                  <View style={s.bubble}>
                    <Text
                      selectable
                      style={{ fontSize: 16, lineHeight: 23, color: ink }}
                    >
                      {turn.question}
                    </Text>
                  </View>
                  <Text style={s.author}>Classroom AI</Text>
                  {turn.error ? (
                    <Text accessibilityRole="alert" style={s.error}>
                      {turn.error}
                    </Text>
                  ) : (
                    <ChatResults
                      reply={turn.reply || null}
                      status={turn.status}
                      busy={busy}
                      pending={turn.pending}
                      ask={(q) => {
                        if (!busy) send(q);
                      }}
                      onReset={
                        last && !busy
                          ? () => {
                              edit("");
                              input.current?.focus();
                            }
                          : undefined
                      }
                    />
                  )}
                  {last && !busy && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => send(turn.question, true)}
                    >
                      <Text style={s.retry}>
                        {turn.error ? "Try again" : "Regenerate answer"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
        {jump && thread && !listening && (
          <Pressable
            style={s.jump}
            accessibilityRole="button"
            accessibilityLabel="Jump to latest"
            onPress={() => {
              follow.current = true;
              scroll.current?.scrollToEnd({ animated: true });
            }}
          >
            <Text style={s.action}>↓ Latest</Text>
          </Pressable>
        )}
        <View style={s.dock}>
          {listening && (
            <>
              <VoiceButton
                active={voice === "listening"}
                level={meter?.level}
                working={voice === "starting" || voice === "stopping"}
                disabled={busy && voice !== "listening"}
                onPress={
                  hasSpeech
                    ? () => {
                        setReview(false);
                        void microphone();
                      }
                    : () => input.current?.focus()
                }
                label={
                  {
                    idle: hasSpeech
                      ? "Tap to speak"
                      : "Tap to open the keyboard",
                    starting: "Starting…",
                    listening: "Listening… Tap to stop",
                    stopping: "Transcribing…",
                  }[voice]
                }
              />
              {voice === "listening" && meter && (
                <View style={s.monitor}>
                  <Text style={s.time}>
                    0:{String(meter.seconds).padStart(2, "0")} / 0:25
                  </Text>
                  <View style={s.track}>
                    <View
                      style={{
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: blue,
                        width: (meter.seconds * 4 + "%") as `${number}%`,
                      }}
                    />
                  </View>
                </View>
              )}
              {meter && (voice === "listening" || voice === "stopping") && (
                <Pressable
                  onPress={cancel}
                  accessibilityRole="button"
                  style={{ padding: 14 }}
                >
                  <Text style={s.action}>
                    {voice === "listening"
                      ? "Discard recording"
                      : "Cancel transcription"}
                  </Text>
                </Pressable>
              )}
            </>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          {review && !listening && !error && (
            <Text style={s.note}>Check the transcript, then tap send.</Text>
          )}
          <QuestionInput
            {...{ input, draft, busy, pending }}
            onChange={edit}
            onStop={stop}
            onSend={() => send(draft)}
            onVoice={
              !listening && hasSpeech
                ? () => {
                    setReview(false);
                    void microphone();
                  }
                : undefined
            }
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  dock: {
    padding: 12,
    borderTopWidth: 1,
    borderColor: "#e7ebf6",
    backgroundColor: "white",
    gap: 8,
  },
  icon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  author: { color: blue, fontSize: 14, fontWeight: "700", marginBottom: 10 },
  retry: { fontSize: 14, color: muted, paddingVertical: 10 },
  jump: {
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 22,
    backgroundColor: "#eaefff",
    marginBottom: 5,
  },
  bubble: {
    backgroundColor: "#eaf0ff",
    alignSelf: "flex-end",
    maxWidth: "92%",
    paddingHorizontal: 17,
    paddingVertical: 12,
    borderRadius: 21,
    marginBottom: 20,
  },
  action: { color: blue, fontWeight: "600", fontSize: 16, textAlign: "center" },
  mode: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 28,
    marginTop: 18,
    gap: 10,
  },
  modeTitle: { fontSize: 16, fontWeight: "600", color: ink },
  note: { fontSize: 13, color: muted, marginTop: 4 },
  monitor: { marginTop: 12, alignItems: "center", gap: 10 },
  time: { fontVariant: ["tabular-nums"], fontSize: 16, color: ink },
  track: {
    width: "58%",
    height: 6,
    borderRadius: 3,
    backgroundColor: "#deddf6",
  },
  page: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderColor: "#edf0f9",
  },
  brand: { fontSize: 19, fontWeight: "700", color: ink, letterSpacing: -0.6 },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    width: "100%",
    maxWidth: 660,
    alignSelf: "center",
  },
  title: {
    fontSize: 31,
    letterSpacing: -1,
    color: ink,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 5,
  },
  subtitle: {
    fontSize: 15,
    color: muted,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 14,
  },
  error: { color: "#a22243", fontSize: 15, lineHeight: 20 },
});
