import { useEffect, useRef, useState } from "react";
import { Keyboard } from "react-native";
import { File } from "expo-file-system";
import { fetch } from "expo/fetch";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { speechUrl, maxQuestionLength } from "../config/assistant";

type Phase = "idle" | "starting" | "listening" | "stopping";

export function useSpeech(
  onTranscript: (text: string) => void,
  setError: (message: string) => void,
) {
  const [voice, setVoice] = useState<Phase>("idle");
  const phase = useRef<Phase>("idle");
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (event) => {
    if (phase.current !== "listening") return;
    if (event.hasError || event.mediaServicesDidReset) {
      void finish(null);
    } else if (event.isFinished) {
      void finish(event.url || recorder.uri);
    }
  });
  function transition(next: Phase) {
    phase.current = next;
    if (mounted.current) setVoice(next);
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    };
  }, []);

  async function finish(uri: string | null) {
    if (!mounted.current || request.current) return;
    transition("stopping");
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 60000);
    let clip: File | undefined;
    try {
      await setAudioModeAsync({ allowsRecording: false });
      if (!uri) {
        setError("Recording interrupted. Tap the mic to try again.");
        return;
      }
      clip = new File(uri);
      const response = await fetch(speechUrl, {
        method: "POST",
        headers: { "Content-Type": "audio/mp4" },
        body: clip,
        signal: controller.signal,
      });
      const result = await response.json();
      if (!mounted.current) return;
      if (!response.ok || !result.text?.trim()) {
        setError(result.error || "No speech detected. Please try again.");
        return;
      }
      onTranscript(result.text.trim().slice(0, maxQuestionLength));
    } catch {
      if (mounted.current)
        setError(
          "Could not transcribe. Check your Wi-Fi and restart Expo and the API, or type below.",
        );
    } finally {
      clearTimeout(timer);
      request.current = null;
      transition("idle");
      try {
        if (clip?.exists) clip.delete();
      } catch {
        // Cache eviction can race with cleanup.
      }
    }
  }

  async function microphone() {
    if (phase.current === "listening") {
      transition("stopping");
      try {
        await recorder.stop();
        await finish(recorder.uri);
      } catch {
        await finish(null);
      }
      return;
    }
    if (phase.current !== "idle") return;
    Keyboard.dismiss();
    setError("");
    transition("starting");
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!mounted.current) return;
      if (!permission.granted) {
        setError("Enable microphone permission for Expo Go in phone settings.");
        transition("idle");
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (!mounted.current) return;
      recorder.record({ forDuration: 25 });
      transition("listening");
    } catch {
      transition("idle");
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      setError(
        "Could not open your microphone. Check permission or type below.",
      );
    }
  }
  return { voice, microphone, hasSpeech: true };
}
