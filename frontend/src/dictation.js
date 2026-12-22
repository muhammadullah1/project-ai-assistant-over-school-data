const silenceMs = 15000;
const maxLength = 500;

export function startDictation(Recognition, draft, write, onFinish) {
  let mic, idleTimer, restartTimer, stopTimer;
  let text = draft.trimEnd();
  let closed = false;
  let stopping = false;
  let message = '';

  function close(reason = message, silent = false) {
    if (closed) return;
    closed = true;
    clearTimeout(idleTimer);
    clearTimeout(restartTimer);
    clearTimeout(stopTimer);
    mic?.abort();
    if (!silent) onFinish(reason);
  }

  function stop(reason = '') {
    if (closed || stopping) return;
    stopping = true;
    message = reason;
    if (!mic) return close();
    // Accept the final transcript emitted by stop(), even when it revises a word.
    stopTimer = setTimeout(() => close(), 1500);
    try {
      mic.stop();
    } catch {
      close();
    }
  }

  function activity() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(
      () =>
        stop('Paused after 15 seconds of silence. Tap the mic to continue.'),
      silenceMs,
    );
  }

  function start() {
    if (closed || stopping) return;
    const prefix = text;
    try {
      const current = new Recognition();
      mic = current;
      current.lang = 'en-US';
      current.continuous = true;
      current.interimResults = true;
      current.onspeechstart = activity;
      current.onresult = ({ results }) => {
        if (closed || current !== mic) return;
        // Each event contains this recognition session's complete, revisable text.
        const parts = Array.from(results, (result) =>
          result[0]?.transcript.trim(),
        );
        const combined = [prefix, ...parts].filter(Boolean).join(' ');
        if (combined !== text) activity();
        text = combined.slice(0, maxLength);
        write(text);
        if (combined.length >= maxLength)
          stop('500-character limit reached. Send this part first.');
      };
      current.onerror = ({ error }) => {
        if (closed || current !== mic || error === 'no-speech') return;
        if (stopping) return close();
        close(
          ['not-allowed', 'service-not-allowed'].includes(error)
            ? 'Microphone permission denied. Allow access or type instead.'
            : 'Dictation interrupted. Tap the mic to continue.',
        );
      };
      current.onend = () => {
        if (closed || current !== mic) return;
        mic = null;
        if (stopping) return close();
        // Some browsers end recognition on a pause even in continuous mode.
        restartTimer = setTimeout(start, 250);
      };
      current.start();
    } catch {
      close('Unable to start the microphone.');
    }
  }

  activity();
  start();
  return { stop, cancel: () => close('', true) };
}
