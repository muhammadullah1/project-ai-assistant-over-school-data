import { useRef } from "react";
import {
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
import { VoiceButton } from "../components/VoiceButton";
import { QuestionInput } from "../components/QuestionInput";
import { ChatResults } from "../components/ChatResults";
import { useChat } from "../hooks/useChat";
import { useSpeech } from "../hooks/useSpeech";
import { blue, ink, muted } from "../theme/colors";

export function AssistantScreen() {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { draft, edit, ask, reply, pending, error, setError } = useChat();
  const { voice, microphone, hasSpeech } = useSpeech(edit, setError);
  const busy = pending || voice !== "idle";
  return (
    <SafeAreaView style={s.page}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.content}
        >
          <View style={s.header}>
            <Svg
              width={32}
              height={32}
              viewBox="0 0 32 32"
              fill="none"
              stroke={blue}
              strokeWidth={3.6}
              strokeLinecap="round"
            >
              <Path d="M4 13v6M10 8v16M16 4v24M22 10v12M28 14v4" />
            </Svg>
            <Text style={s.brand}>Classroom AI</Text>
          </View>
          <Text style={s.title}>School records</Text>
          <Text style={s.subtitle}>Ask about students, classes or fees.</Text>
          <VoiceButton
            active={voice === "listening"}
            disabled={busy && voice !== "listening"}
            onPress={hasSpeech ? microphone : () => input.current?.focus()}
            label={
              {
                idle: hasSpeech ? "Tap to speak" : "Tap to open the keyboard",
                starting: "Starting…",
                listening: "Listening… Tap to stop",
                stopping: "Transcribing…",
              }[voice]
            }
          />
          {Platform.OS !== "web" && (
            <Text style={s.subtitle}>Your Mac transcribes up to 25 seconds of audio.</Text>
          )}
          <View style={s.section}>
            <QuestionInput
              input={input}
              draft={draft}
              busy={busy}
              pending={pending}
              onChange={edit}
              onSend={() => ask(draft)}
            />
            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
            )}

            <ChatResults
              reply={reply}
              pending={pending}
              busy={busy}
              ask={ask}
              onReset={() => edit("")}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#f8f9ff" },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingVertical: 24,
  },
  header: {
    flexDirection: "row",
    gap: 9,
    alignItems: "center",
    paddingHorizontal: 24,
  },
  brand: { fontWeight: "700", fontSize: 21, letterSpacing: -0.6, color: ink },
  title: {
    textAlign: "center",
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: -1.1,
    color: ink,
    marginTop: 44,
  },
  subtitle: { textAlign: "center", fontSize: 16, color: muted, marginTop: 8 },
  section: { paddingHorizontal: 22, marginTop: 32 },
  error: { color: "#a22243", fontSize: 16, lineHeight: 22, marginTop: 14 },
});
