import { useEffect, useRef, useState } from "react";
import { Keyboard } from "react-native";
import { requestAnswer, type ChatReply } from "../api/chat";
import { chatUrl } from "../config/assistant";
import { timeoutMs } from "../config/api.json";

export function useChat() {
  const [draft, setDraft] = useState("");
  const [reply, setReply] = useState<ChatReply | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const roster = useRef<ChatReply["roster"]>(undefined);
  const current = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      current.current?.abort();
      current.current = null;
    },
    [],
  );

  function edit(text: string) {
    setDraft(text);
    setReply(null);
    setError("");
  }

  async function ask(value: string) {
    const question = value.trim();
    if (!question || current.current) return;
    Keyboard.dismiss();
    edit(question);
    setPending(true);
    const controller = new AbortController();
    current.current = controller;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const result = await requestAnswer(
        chatUrl,
        question,
        controller.signal,
        roster.current,
      );
      if (current.current === controller) {
        roster.current = result.roster;
        setReply(result);
      }
    } catch {
      if (current.current === controller) {
        setError(
          controller.signal.aborted
            ? "The assistant took too long. Try a shorter question."
            : "No answer received. Check that the school server is running and reachable, then try again.",
        );
      }
    } finally {
      clearTimeout(timer);
      if (current.current === controller) {
        current.current = null;
        setPending(false);
      }
    }
  }

  return { draft, reply, pending, error, setError, edit, ask };
}
