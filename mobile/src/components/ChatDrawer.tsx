import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import type { Chat } from "../hooks/useChat";
import { ink, blue, muted } from "../theme/colors";
export function ChatDrawer({
  chats,
  id,
  select,
  remove,
  close,
}: {
  chats: Chat[];
  id: number | null;
  select: (id: number | null) => void;
  remove: (id: number) => void;
  close: () => void;
}) {
  const [search, setSearch] = useState("");
  return (
    <Modal
      animationType="slide"
      onRequestClose={close}
      presentationStyle="pageSheet"
    >
      <SafeAreaView style={{ flex: 1, padding: 22 }}>
        <View style={s.row}>
          <Text
            style={{ flex: 1, fontSize: 23, fontWeight: "700", color: ink }}
          >
            Recent chats
          </Text>
          <Pressable accessibilityRole="button" onPress={close}>
            <Text style={s.link}>Done</Text>
          </Pressable>
        </View>
        <TextInput
          accessibilityLabel="Search chats"
          placeholder="Search chats"
          value={search}
          onChangeText={setSearch}
          style={s.search}
        />
        <Pressable accessibilityRole="button" onPress={() => select(null)}>
          <Text style={s.link}>＋ New chat</Text>
        </Pressable>
        <ScrollView keyboardShouldPersistTaps="handled">
          {chats
            .filter((c) =>
              c.turns.some((t) =>
                t.question.toLowerCase().includes(search.trim().toLowerCase()),
              ),
            )
            .map((c) => (
              <View key={c.id} style={s.row}>
                <Pressable
                  accessibilityRole="button"
                  style={{ flex: 1 }}
                  onPress={() => select(c.id)}
                >
                  <Text
                    numberOfLines={2}
                    style={{ color: c.id === id ? blue : ink, fontSize: 16 }}
                  >
                    {c.turns[0].question}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete chat"
                  onPress={() => remove(c.id)}
                >
                  <Text style={{ color: muted, padding: 12 }}>Delete</Text>
                </Pressable>
              </View>
            ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  link: { color: blue, fontSize: 16, fontWeight: "600", paddingVertical: 14 },
  search: {
    backgroundColor: "#f3f5fc",
    padding: 15,
    fontSize: 16,
    borderRadius: 15,
    color: ink,
  },
});
