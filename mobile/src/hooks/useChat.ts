import { useEffect, useState, useRef } from "react";
import { Keyboard } from "react-native";
import { requestAnswer, type ChatReply } from "../api/chat";
import { timeoutMs } from "../config/api.json";
interface Turn {
  key: number;
  question: string;
  pending: boolean;
  status?: string;
  reply?: ChatReply;
  error?: string;
}
export interface Chat {
  id: number;
  turns: Turn[];
}

export function useChat() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [id, setId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const requests = useRef(new Map());
  const sequence = useRef(0);
  const thread = chats.find((chat) => chat.id === id);
  const active = useRef(id);
  active.current = id;
  const busy = Boolean(thread?.turns.at(-1)?.pending);
  useEffect(
    () => () => {
      for (const request of requests.current.values()) request.abort();
    },
    [],
  );

  function selectChat(key: number | null) {
    setId(key);
    setDraft("");
  }

  function removeChat(key: number) {
    requests.current.get(key)?.abort();
    if (key === id) selectChat(null);
    setChats((old) => old.filter((chat) => chat.id !== key));
  }

  async function ask(value: string, retry = false) {
    Keyboard.dismiss();
    const question = value.trim();
    if (!question || requests.current.has(id)) return;
    const key = id ?? ++sequence.current;
    const controller = new AbortController();
    requests.current.set(key, controller);
    const previous = thread?.turns || [];
    const history = retry ? previous.slice(0, -1) : previous;
    const initial = {
      question,
      pending: true,
      status: "Reading your question",
      key: ++sequence.current,
    };
    setId(key);
    if (!retry) setDraft("");
    setChats((old) => [
      { id: key, turns: [...history, initial] },
      ...old.filter((c) => c.id !== key),
    ]);
    function update(patch: Partial<Turn>) {
      setChats((old) =>
        old.map((c) =>
          c.id === key
            ? { ...c, turns: [...history, { ...initial, ...patch }] }
            : c,
        ),
      );
    }
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    try {
      const reply = await requestAnswer(
        question,
        controller.signal,
        (progress) =>
          update({
            status: progress.status,
            reply: progress.answer ? { ...progress, sources: [] } : undefined,
          }),
        history.at(-1)?.reply,
      );
      update({ reply, pending: false });
    } catch {
      const error = timedOut
        ? "The request timed out. Try again or narrow the question."
        : controller.signal.aborted
          ? "Response stopped."
          : "No answer received. Check the connection and try again.";
      update({ pending: false, error });
      if (!retry && !controller.signal.aborted && active.current === key)
        setDraft((old) => old || question);
    } finally {
      clearTimeout(timeout);
      requests.current.delete(key);
    }
  }
  return {
    chats,
    id,
    thread,
    busy,
    draft,
    setDraft,
    selectChat,
    removeChat,
    ask,
    stop: () => requests.current.get(id)?.abort(),
  };
}
