import { useEffect, useState, useRef } from 'react';
import { streamAnswer } from './streamAnswer';

export function useConversations() {
  const [chats, setChats] = useState([]);
  const [id, setId] = useState(null);
  const [draft, setDraft] = useState('');
  const requests = useRef(new Map());
  const sequence = useRef(0);
  const thread = chats.find((chat) => chat.id === id);
  const busy = Boolean(thread?.turns.at(-1)?.pending);
  useEffect(
    () => () => {
      for (const request of requests.current.values()) request.abort();
    },
    [],
  );

  function selectChat(key) {
    setId(key);
    setDraft('');
  }

  function removeChat(key) {
    requests.current.get(key)?.abort();
    if (key === id) selectChat(null);
    setChats((old) => old.filter((chat) => chat.id !== key));
  }

  async function ask(value, retry = false) {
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
      status: 'Reading your question',
      key: ++sequence.current,
    };
    setId(key);
    if (!retry) setDraft('');
    setChats((old) => [
      { id: key, turns: [...history, initial] },
      ...old.filter((c) => c.id !== key),
    ]);
    function update(patch) {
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
    }, 60000);
    try {
      const reply = await streamAnswer(
        question,
        controller.signal,
        update,
        history.at(-1)?.roster,
        history.at(-1)?.previous,
      );
      update({ ...reply, pending: false });
    } catch {
      const error = timedOut
        ? 'The request timed out. Try again or narrow the question.'
        : controller.signal.aborted
          ? 'Response stopped.'
          : 'Could not finish the answer. Check the connection and try again.';
      update({ pending: false, error });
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
