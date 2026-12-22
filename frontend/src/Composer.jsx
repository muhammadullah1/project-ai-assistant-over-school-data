import React, { useState, useRef, useEffect } from 'react';
import { ArrowUp, Mic, Square } from 'lucide-react';
import { startDictation } from './dictation';
export function Composer({ ask, busy, draft, setDraft, stop }) {
  const ref = useRef(null);
  const field = useRef(null);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => () => ref.current?.cancel(), []);
  useEffect(() => {
    const textarea = field.current;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(150, textarea.scrollHeight) + 'px';
  }, [draft]);
  function talk() {
    if (listening) {
      ref.current?.stop();
      return;
    }
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setNotice('Use keyboard dictation or open this page in Chrome.');
      return;
    }
    setNotice('');
    if (draft.length >= 500) {
      setNotice('500-character limit reached. Send this part first.');
      return;
    }
    setListening(true);
    ref.current = startDictation(Recognition, draft, setDraft, (message) => {
      setNotice(message);
      setListening(false);
    });
  }
  function submit(e) {
    e.preventDefault();
    if (!busy && !listening && draft.trim()) {
      setNotice('');
      ask(draft);
    }
  }
  return (
    <form onSubmit={submit}>
      <div className="composer">
        <textarea
          ref={field}
          rows="2"
          maxLength={500}
          aria-label="Question"
          placeholder={
            listening ? 'Listening…' : 'Ask about a student, class, or payment…'
          }
          value={draft}
          onChange={(e) => {
            if (listening) {
              ref.current?.cancel();
              setListening(false);
            }
            setNotice('');
            setDraft(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing)
              submit(e);
          }}
        />
        <div className="tools">
          <span role="status">
            {listening
              ? 'Listening… Tap stop when done'
              : notice ||
                (busy ? 'You can type your next question' : 'Enter to send')}
          </span>
          <button
            type="button"
            disabled={busy}
            aria-label={listening ? 'Stop listening' : 'Dictate question'}
            className={listening ? 'live' : ''}
            onClick={talk}
          >
            {listening ? <Square size={16} /> : <Mic size={20} />}
          </button>
          {busy ? (
            <button
              key="stop"
              type="button"
              aria-label="Stop response"
              title="Stop response"
              className="stop"
              onClick={stop}
            >
              <Square size={15} fill="currentColor" />
            </button>
          ) : (
            <button
              key="send"
              type="submit"
              className="send"
              disabled={listening || !draft.trim()}
              aria-label="Send question"
            >
              <ArrowUp size={21} />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
