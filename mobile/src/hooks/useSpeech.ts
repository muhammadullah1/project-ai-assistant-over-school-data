import { useState, useEffect } from "react";
import { Platform, Keyboard } from "react-native";
import { requireOptionalNativeModule } from "expo";
import { maxQuestionLength, speechLocale } from "../config/assistant";

// Expo Go lacks the native module. Avoid loading the package in that client.
type SpeechLibrary = typeof import("expo-speech-recognition");
const library: SpeechLibrary | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoSpeechRecognition")
    ? require("expo-speech-recognition")
    : null;
const speech = library?.ExpoSpeechRecognitionModule;
const useSpeechRecognitionEvent: SpeechLibrary["useSpeechRecognitionEvent"] =
  library?.useSpeechRecognitionEvent ?? (() => undefined);

export function useSpeech(
  onTranscript: (text: string) => void,
  setError: (message: string) => void,
) {
  const [voice, setVoice] = useState<
    "idle" | "starting" | "listening" | "stopping"
  >("idle");
  useSpeechRecognitionEvent("start", () => setVoice("listening"));
  useSpeechRecognitionEvent("result", (event) => {
    const text = event.results[0]?.transcript;
    if (text) onTranscript(text.slice(0, maxQuestionLength));
  });
  useSpeechRecognitionEvent("end", () => setVoice("idle"));
  useSpeechRecognitionEvent("error", (event) => {
    setVoice("idle");
    setError(
      event.error === "not-allowed"
        ? "Enable microphone and speech permissions in settings or type below."
        : "Couldn’t hear your question. Try speaking again or type below.",
    );
  });
  useEffect(() => () => speech?.abort(), []);

  async function microphone() {
    if (!speech) return;
    Keyboard.dismiss();
    setError("");
    try {
      if (voice === "listening") {
        setVoice("stopping");
        speech.stop();
        return;
      }
      if (voice !== "idle") return;
      if (!speech.isRecognitionAvailable()) {
        setError(
          "Speech recognition is unavailable here. Type your question below.",
        );
        return;
      }
      setVoice("starting");
      if (
        Platform.OS !== "web" &&
        !(await speech.requestPermissionsAsync()).granted
      ) {
        setVoice("idle");
        setError(
          "Enable microphone and speech permissions in settings or type below.",
        );
        return;
      }
      speech.start({
        lang: speechLocale,
        interimResults: true,
        continuous: false,
      });
    } catch {
      setVoice("idle");
      setError(
        "Couldn’t start speech recognition. Check microphone access or type below.",
      );
    }
  }

  return {
    voice,
    microphone,
    hasSpeech: Boolean(speech),
    meter: undefined as { seconds: number; level: number } | undefined,
    cancel: () => speech?.abort(),
  };
}
