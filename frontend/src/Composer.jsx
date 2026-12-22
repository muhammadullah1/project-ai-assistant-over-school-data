import React, { useState, useRef, useEffect } from 'react';
import { ArrowUp, Mic, Square } from 'lucide-react';
export function Composer({ ask, busy, draft, setDraft, stop }) {
  const ref = useRef(null);
  const field = useRef(null);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => () => ref.current?.abort(), []);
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
    const mic = (ref.current = new Recognition());
    mic.lang = 'en-US';
    mic.interimResults = true;
    mic.onresult = (e) => setDraft(e.results[0][0].transcript.slice(0, 500));
    mic.onend = () => setListening(false);
    mic.onerror = () => {
      setNotice('Check microphone permission or type your question.');
      setListening(false);
    };
    try {
      mic.start();
      setListening(true);
    } catch {
      setNotice('Unable to start the microphone.');
    }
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
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing)
              submit(e);
          }}
        />
        <div className="tools">
          <span>
            {listening
              ? 'Listening…'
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
