import Constants from "expo-constants";
import { Platform } from "react-native";
import api from "./api.json";

const override = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
const metroHost = Constants.expoConfig?.hostUri;

function getBaseUrl() {
  if (override) return override;
  if (Platform.OS === "web") return "";
  if (__DEV__ && metroHost) return `http://${metroHost}`;
  const host = Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1";
  return `http://${host}:${api.port}`;
}

export const speechUrl = getBaseUrl() + api.speechPath;
export const chatUrl = getBaseUrl() + api.chatPath;
export const maxQuestionLength = 500;
export const speechLocale =
  process.env.EXPO_PUBLIC_SPEECH_LOCALE?.trim() || "en-US";
export const examples = [
  "How many students are in class 9S?",
  "Top 10 students with the highest dues",
  "List students who paid in full",
  "Who are the fee defaulters in class 10F?",
  "Show fee history of Mahnoor",
  "How many library books can I borrow?",
  "List struck off students.",
];
