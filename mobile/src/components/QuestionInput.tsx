import type { Ref } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { blue, ink, muted } from "../theme/colors";
import { maxQuestionLength } from "../config/assistant";

interface Props {
  input: Ref<React.ComponentRef<typeof TextInput>>;
  draft: string;
  busy: boolean;
  pending: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  onVoice?: () => void;
}

export function QuestionInput({
  input,
  draft,
  busy,
  pending,
  onChange,
  onSend,
  onStop,
  onVoice,
}: Props) {
  const disabled = !pending && (busy || !draft.trim());
  return (
    <View style={s.composer}>
      <TextInput
        ref={input}
        style={s.input}
        accessibilityLabel="Question"
        placeholder="Ask about school records…"
        placeholderTextColor={muted}
        maxLength={maxQuestionLength}
        editable={!busy || pending}
        multiline
        value={draft}
        onChangeText={onChange}
      />
      {onVoice && !pending && (
        <Pressable
          disabled={busy}
          onPress={onVoice}
          accessibilityLabel="Tap to speak"
          accessibilityRole="button"
          style={{ padding: 10 }}
        >
          <Svg
            width={24}
            height={24}
            viewBox="0 0 24 24"
            fill="none"
            stroke={blue}
            strokeWidth={2}
            strokeLinecap="round"
          >
            <Path d="M9 5a3 3 0 016 0v7a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v4M9 22h6" />
          </Svg>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={pending ? "Stop answer" : "Send question"}
        disabled={disabled}
        style={({ pressed }) => [
          s.send,
          disabled && { backgroundColor: "#a39ee1" },
          pressed && { opacity: 0.7 },
        ]}
        onPress={pending ? onStop : onSend}
      >
        {pending ? (
          <View
            style={{
              width: 16,
              height: 16,
              borderRadius: 3,
              backgroundColor: "white",
            }}
          />
        ) : (
          <Svg width={24} height={24} viewBox="0 0 24 24">
            <Path
              d="M12 20V4M5 11l7-7 7 7"
              fill="none"
              stroke="white"
              strokeWidth={2.3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        )}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  composer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#d8dbee",
    padding: 9,
    borderRadius: 22,
    boxShadow: "0px 4px 14px rgba(42,43,100,0.05)",
  },
  input: {
    flex: 1,
    fontSize: 17,
    color: ink,
    lineHeight: 24,
    maxHeight: 120,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  send: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: blue,
  },
});
