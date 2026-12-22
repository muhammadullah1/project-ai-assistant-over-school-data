import type { Ref } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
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
}

export function QuestionInput({
  input,
  draft,
  busy,
  pending,
  onChange,
  onSend,
}: Props) {
  const disabled = busy || !draft.trim();
  return (
    <View style={s.composer}>
      <TextInput
        ref={input}
        style={s.input}
        accessibilityLabel="Question"
        placeholder="Type your question…"
        placeholderTextColor={muted}
        maxLength={maxQuestionLength}
        editable={!busy}
        multiline
        value={draft}
        onChangeText={onChange}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send question"
        disabled={disabled}
        style={({ pressed }) => [
          s.send,
          disabled && { backgroundColor: "#a39ee1" },
          pressed && { opacity: 0.7 },
        ]}
        onPress={onSend}
      >
        {pending ? (
          <ActivityIndicator color="white" />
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
